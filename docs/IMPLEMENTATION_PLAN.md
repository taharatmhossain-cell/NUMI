# NUMI — Implementation Plan (revised)

Status: approved by the project owner on 2026-12-15. Supersedes the open decisions in the audit. The PRD, design system and technical architecture documents remain the product source of truth; this plan records the decisions and milestones for building the first interactive activity.

NUMI is educational software, not a diagnostic or clinical tool.

## 1. Working rules

- One milestone at a time. The next milestone starts only after the owner has seen the previous report.
- Correctness and accessibility outrank the suggested schedule. A milestone that is not verified is not finished, however late it is.
- No new infrastructure or dependencies beyond those named here. No database, authentication or recommendation engine until the core activity works.
- Never claim a test passed unless it was actually executed and its output seen.

### Evidence labels

Every milestone report labels each result with one of:

| Label | Meaning |
|---|---|
| Executed (Claude) | Claude ran it in its own environment and saw the output. |
| Executed (owner) | The owner ran it locally and pasted the output. |
| Inspected only | Read from code; nothing was run. |
| Not verified | Neither run nor inspected. |

Execution preference: Claude Code with access to the local repository. If that is unavailable, Claude supplies exact Windows PowerShell commands and waits for the real output.

### Milestone report format

1. Changed files.
2. Commands executed, and by whom.
3. Test results, verbatim.
4. What was not verified.
5. Remaining limitations.

## 2. Product decisions

1. The first activity teaches number decomposition with the make-ten strategy.
2. Start from the larger addend: 5 + 8 is shown as 8 + 5, then 8 + 2 + 3, then 10 + 3, then 13. When the addends are equal, the first stays first.
3. Make-ten is one strategy, not a rule for every sum. Pairs where it is unnecessary get a plain explanation.
4. The activity has counters, a ten frame, move/undo/reset, guided steps, progressive hints and an independent transfer problem (9 + 4).
5. No timers, streaks, scores or punitive language. Wording is non-diagnostic.

## 3. Architecture decision: connected-first

| Concern | Owner |
|---|---|
| Strategy and plan for a pair (start group, moves, steps) | Backend `/api/math/decompose` |
| Whether an arrangement or an answer is correct | Backend `/api/math/validate` |
| Hints and explanations, built from verified facts | Backend `/api/tutor/*` |
| Counter positions, undo/reset, group sizes, ten-frame capacity | Frontend state machine |

The frontend enforces structural invariants only: counters are conserved, group sizes are never negative, and the ten frame holds at most ten. It never grades a mathematical answer.

If the backend is unreachable, the activity shows a calm retry state. Nothing is graded and the learner's counter positions are kept. This replaces the earlier "usable if backend is unavailable" requirement.

## 4. Input policy

All numeric inputs are strict integers.

- `first`, `second`: 0–20 inclusive. `target` is fixed at 10 and is not a request field.
- Rejected with HTTP 422: booleans, strings (including `"8"`), decimals (including `8.0`), null, missing fields, unknown fields, out-of-range values.
- Strictness must be proven by tests that submit each rejected kind. It is not assumed from the schema.

## 5. Strategy classification

The strategy describes whether a make-ten split is needed, and it is decided from the addends, not from whether the sum reaches ten. A sum at or above ten does not by itself mean a split applies.

Let `L` be the larger addend and `S` the smaller (the first addend wins a tie). Apply in this order:

| # | Condition | `strategy` | Meaning |
|---|---|---|---|
| 1 | `L >= 10` | `larger_addend_at_or_above_ten` | A group of ten (or more) already exists; there is nothing to complete. |
| 2 | `L + S < 10` | `sum_below_ten` | The total never reaches ten. |
| 3 | `L + S == 10` | `total_is_ten` | The two groups make exactly ten with nothing left over. |
| 4 | otherwise (`L < 10`, `L + S > 10`) | `make_ten` | Move `10 - L` counters from the other group; the remainder `S - (10 - L)` is at least 1. |

Expected results (these become engine tests in M1):

| Pair | Strategy | Start | Moved | Remainder | Total |
|---|---|---|---|---|---|
| 8 + 5 | `make_ten` | 8 | 2 | 3 | 13 |
| 5 + 8 | `make_ten`, swapped | 8 | 2 | 3 | 13 |
| 7 + 7 | `make_ten` | 7 | 3 | 4 | 14 |
| 9 + 4, 4 + 9 | `make_ten` | 9 | 1 | 3 | 13 |
| 9 + 9 | `make_ten` | 9 | 1 | 8 | 18 |
| 8 + 2, 2 + 8, 9 + 1, 5 + 5 | `total_is_ten` | — | — | — | 10 |
| 8 + 1, 1 + 8, 8 + 0, 0 + 0 | `sum_below_ten` | — | — | — | 9, 9, 8, 0 |
| 10 + 0, 10 + 4, 4 + 10, 12 + 3, 20 + 20 | `larger_addend_at_or_above_ten` | — | — | — | 10, 14, 14, 15, 40 |

Response shape for `POST /api/math/decompose`:

```json
{"first": 5, "second": 8, "total": 13, "strategy": "make_ten", "swapped": true,
 "start": 8, "other": 5, "moved": 2, "remainder": 3,
 "steps": ["5 + 8 = 8 + 5", "8 + 5 = 8 + 2 + 3", "8 + 2 = 10", "10 + 3 = 13"],
 "reason": null}
```

For the three non-make-ten strategies, `moved` and `remainder` are `null`, `steps` holds the plain sum (preceded by the swap step when relevant) and `reason` is a short learner-facing sentence.

## 6. `/api/math/validate` contract (implemented in M2)

Request: a JSON object discriminated by `kind`. Every field is required; unknown fields are rejected.

| `kind` | Fields |
|---|---|
| `groups` | `first`, `second` (0–20); `group_a` = counters in the group that began with the larger addend; `group_b` = counters in the other group (each 0–40) |
| `answer` | `first`, `second` (0–20); `value` (0–40) |

Response (HTTP 200 for every well-formed request, including incorrect ones):

```json
{"outcome": "correct | incorrect | not_applicable", "code": "<one code below>", "strategy": "<strategy>"}
```

The response never contains the expected total or expected group sizes. Explanations are the tutor's job.

Rules for `groups`, evaluated in order:

1. `group_a + group_b` is not the total → `incorrect`, `counts_mismatch` (a visual-state bug; the frontend treats it as an error, not as learner feedback).
2. Strategy is not `make_ten` → `not_applicable`, `no_split_needed`.
3. `group_a == 10` → `correct`, `ten_complete`.
4. `group_a < 10` → `incorrect`, `needs_more`.
5. `group_a > 10` → `incorrect`, `over_ten`.

Rules for `answer`:

1. `value` equals the total → `correct`, `answer_correct`.
2. Otherwise → `incorrect`, `answer_incorrect`.

Other semantics:

- HTTP 422 for any schema violation (section 4). Malformed input never produces a 500.
- No side effects and no persistence. The same request always gives the same response.
- The frontend decides what to display from `outcome` and `code` only.

## 7. Other endpoints

- `POST /api/math/decompose`: section 5.
- `POST /api/tutor/hint` (M6): `first`, `second`, `level` (1–3), `group_a`, `group_b`. Deterministic templates built from verified facts. Level 1 asks a guiding question, level 2 points at the empty ten-frame cells, level 3 names the move.
- `POST /api/tutor/explain` (M6): `first`, `second`. Explanation tied to the strategy and the verified steps.
- `GET /health`: exists.

Hints used and independence of the transfer problem are held in the activity's in-memory session state for now.

## 8. Reproducible setup (M0)

Backend: `requirements.txt` holds runtime dependencies, `requirements-dev.txt` adds pytest, and `pytest.ini` sets `pythonpath = .` so both `pytest` and `python -m pytest` work from `backend/`. Exact versions are recorded once an install has succeeded.

Frontend: exact versions in `package.json`, a committed `package-lock.json`, `engines` and `.nvmrc`. Install with `npm ci`. Scripts: `typecheck`, `test`, `build`. Approved test dependencies: Vitest, jsdom, React Testing Library (with its peer dependency `@testing-library/dom`), user-event and jest-dom.

Where the frontend and backend must agree on a number or a rule, a shared set of expected cases is used by both test suites so they cannot drift.

## 9. Accessibility priorities

P0, built into the activity milestones:

1. Focus indicator of at least 3:1 contrast against every background it appears on (the current one measures 2.03:1 on white).
2. Complete keyboard operation with real buttons: move one counter, move one back, undo, reset, check. Moves are never drag-only.
3. Groups, not individual counters, are the unit of focus. Each group is a labelled group with its count in text.
4. A polite live region announces results of moves and checks.
5. Meaning never relies on colour alone. The ten frame uses shape and a numeric label, and filled/empty cells have at least 3:1 non-text contrast.
6. Activity controls are at least 44 px; focus moves sensibly when steps are revealed.

P1 (M3): failing text greys moved into tokens at 4.5:1 minimum, supporting text at 13 px or more, a loaded or deliberately chosen font, maths expressions at 24–36 px in the activity.

P2 (later): heading order, brand link semantics, `role="img"` on illustrations, navigation touch targets, 320 px review.

## 10. Acceptance criteria for the first activity

| # | Criterion | Verified by |
|---|---|---|
| 1 | Two quantities are shown as separate groups with counts in text. | Component test |
| 2 | The plan comes from the backend. If unreachable, a retry state appears and nothing is graded. | Component test with a mocked failure |
| 3 | Counters move one at a time; undo and reset work; counters are conserved at every step. | State-machine tests |
| 4 | The ten frame never holds more than 10; the start group never drops below its starting count. | State-machine tests |
| 5 | Check calls `/validate`; the frontend contains no grading logic. | Code review and test |
| 6 | After a correct check, steps appear one at a time (swap if needed, split, make ten, add the rest). | Component test |
| 7 | Hints come in three levels; hints used are counted in session state. | Component test |
| 8 | Pairs where make-ten is unnecessary show a plain explanation, not a split. | Engine tests and one component test |
| 9 | Transfer problem 9 + 4: the learner moves counters and enters an answer, validated by the backend; the session records independent or with-hints. | Component test |
| 10 | The whole flow works by keyboard alone. | Component test and manual checklist |
| 11 | No timers, streaks or scores; wording is non-diagnostic and non-punitive. | Manual review |
| 12 | Reduced-motion preference is respected; nothing essential depends on animation. | CSS check and manual |
| 13 | Works at 320 px with no horizontal scroll. | Manual (browser) |
| 14 | Text contrast at least 4.5:1; focus ring and ten-frame cells at least 3:1. | Computed ratios |

Criteria 13, 14 and the keyboard checklist are partly manual and are reported as such.

## 11. Milestones

| # | Milestone | Done when |
|---|---|---|
| M0 | Reproducible setup | Pinned frontend dependencies and committed lockfile; pytest config; scripts; existing backend tests run; frontend typecheck, smoke tests and build run; `npm ci` from a clean `node_modules` works. All with owner-pasted output. |
| M1 | Maths engine v2 | Pure-Python engine implementing section 5, strict schemas implementing section 4, `/decompose`, and engine tests covering every row of the section 5 table plus every rejected input kind. Engine verified independently before any frontend use. |
| M2 | `/validate` | Section 6 implemented exactly, with tests for every rule and code. |
| M3 | Token and CSS accessibility fixes (P1, focus ring) | Contrast ratios recomputed and reported. |
| M4 | Activity state machine | Pure TypeScript, no UI; Vitest tests for transitions and invariants. |
| M5 | Activity components | Keyboard operation, live region, API client, retry state; component tests. |
| M6 | Tutor hint and explain | Endpoints, UI wiring, tests. |
| M7 | Transfer problem, session record, acceptance run | Every criterion in section 10 reported with its evidence label. |

Anything not covered by M0–M7 (persistence, progress, recommendations, number line, audio, check-in screen) is deferred until the core activity is verified.
