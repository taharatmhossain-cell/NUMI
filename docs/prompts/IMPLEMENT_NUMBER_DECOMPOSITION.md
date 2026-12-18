# Implementation Prompt — First Interactive Number Decomposition Activity

You are the senior frontend engineer and educational interaction designer implementing NUMI's first complete learning activity.

Before coding, read docs/PRD.md, docs/DESIGN_SYSTEM.md, and docs/TECHNICAL_ARCHITECTURE.md.

## Objective
Build an interactive, accessible activity that helps a learner understand how to make ten when adding two numbers. Use 8 + 5 as the default example. The learner explores splitting 5 into 2 and 3, combines 8 and 2 to make 10, then adds the remaining 3. Present this as one useful strategy, not a diagnosis.

## Learning flow
1. Present 8 + 5.
2. Display 8 counters and 5 counters as separate groups.
3. Explain the goal: explore making a group of ten.
4. Let the learner move or select 2 counters from the second group into the first.
5. Show groups of 10 and 3.
6. Reveal progressively: 8 + 5; 8 + 2 + 3; 10 + 3; 13.
7. Ask a transfer question such as 9 + 4.
8. Give supportive feedback and record whether the transfer was completed independently.

## Interaction
- Drag-and-drop must not be the only way to move counters.
- Provide accessible controls such as Move one counter and Undo.
- Support keyboard operation and visible focus.
- Make quantities clear in text, not colour alone.
- Keep instructions short.
- Allow reset and retry.
- Avoid timers, streak pressure, punitive scoring, and unnecessary animation.
- Respect reduced-motion preferences.

## Correctness
- Use deterministic logic for calculations and answer validation.
- Never ask an LLM to calculate or verify answers.
- Keep visual counter counts synchronised with application state.
- Validate state transitions.
- Add tests for decomposition and edge cases.

## Technical requirements
- Reusable React + TypeScript components.
- Separate state/calculation logic from presentation.
- Use design tokens in frontend/src/styles/tokens.css.
- Use SVG or semantic HTML for counters and ten-frame visuals.
- Responsive layout.
- Accessible labels and keyboard support.
- ~~Core activity remains usable if backend is unavailable.~~ **Superseded** by docs/IMPLEMENTATION_PLAN.md: the first MVP is connected-first. If the backend is unreachable the activity shows a retry state and does not grade.

## Suggested components
NumberDecompositionActivity, CounterGroup, Counter, TenFrame, DecompositionSteps, ActivityFeedback, AccessibleMoveControls.

## Acceptance criteria
1. Learner sees 8 and 5 as separate quantities.
2. Learner can move exactly 2 counters.
3. Interface then represents 10 and 3.
4. Equations remain correct.
5. Undo and reset work.
6. Keyboard users can complete the task.
7. Mobile and desktop layouts work.
8. Reduced motion is respected.
9. Transfer problem can be attempted.
10. Activity records hint use and independent transfer success.
11. Tests cover calculation and state transitions.

First inspect the repository. Explain component structure and state model. Implement incrementally. Run tests and a production build. Report what was actually tested and what remains incomplete. Do not redesign the whole app or add unrelated features.
