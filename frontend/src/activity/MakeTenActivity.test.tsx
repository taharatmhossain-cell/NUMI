import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MakeTenActivity from './MakeTenActivity'
import type { DecompositionResponse, GroupValidationResponse } from '../api/math'

const makeTenPlan: DecompositionResponse = {
  first: 8,
  second: 5,
  total: 13,
  strategy: 'make_ten',
  swapped: false,
  start: 8,
  other: 5,
  moved: 2,
  remainder: 3,
  steps: ['Split 5 into 2 and 3.', 'Move 2 from 5 to complete 10.', 'Add the remaining 3.'],
  reason: null,
}
const transferPlan: DecompositionResponse = {
  first: 9, second: 4, total: 13, strategy: 'make_ten', swapped: false,
  start: 9, other: 4, moved: 1, remainder: 3,
  steps: ['Split 4 into 1 and 3.', 'Move 1 from 4 to complete 10.', 'Add the remaining 3.'], reason: null,
}

function jsonResponse(value: unknown, ok = true): Response {
  return { ok, status: ok ? 200 : 503, json: async () => value } as Response
}

function mockFetch(...responses: Response[]) {
  const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(responses.shift() ?? jsonResponse({})))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function readyActivity() {
  const user = userEvent.setup()
  render(<MakeTenActivity onBack={vi.fn()} />)
  await screen.findByRole('heading', { name: 'Let\u2019s make ten.' })
  return user
}

async function reachTransfer(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Check groups' }))
  await screen.findByText(makeTenPlan.steps[0])
  await user.click(screen.getByRole('button', { name: 'Show next step' }))
  await user.click(screen.getByRole('button', { name: 'Show next step' }))
  await user.click(screen.getByRole('button', { name: 'Try the 9 + 4 transfer activity' }))
  await screen.findByRole('heading', { name: 'Try one on your own.' })
}

async function completePracticeAndEnterTransfer(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
  await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
  expect(screen.getByRole('group', { name: 'Group A, 10 counters' })).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Group B, 3 counters' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Check groups' }))
  await screen.findByText(makeTenPlan.steps[0])
  await user.click(screen.getByRole('button', { name: 'Show next step' }))
  await user.click(screen.getByRole('button', { name: 'Show next step' }))
  await user.click(screen.getByRole('button', { name: 'Try the 9 + 4 transfer activity' }))
  await screen.findByRole('heading', { name: 'Try one on your own.' })
}

afterEach(() => vi.unstubAllGlobals())

describe('MakeTenActivity', () => {
  it('loads the initial 8 + 5 plan from the backend using the exact request shape', async () => {
    const fetchMock = mockFetch(jsonResponse(makeTenPlan))
    await readyActivity()

    expect(fetchMock).toHaveBeenCalledWith('/api/math/decompose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first: 8, second: 5 }),
      signal: undefined,
    })
    expect(screen.getByRole('group', { name: 'Group A, 8 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 5 counters' })).toBeInTheDocument()
  })

  it('uses M4 movement, undo and reset, with keyboard operable named controls', async () => {
    mockFetch(jsonResponse(makeTenPlan))
    const user = await readyActivity()
    await user.tab()
    const move = screen.getByRole('button', { name: 'Move one counter to Group A' })
    expect(move).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('group', { name: 'Group A, 9 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 4 counters' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByRole('group', { name: 'Group A, 8 counters' })).toBeInTheDocument()
    await user.click(move)
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(screen.getByRole('group', { name: 'Group A, 8 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 5 counters' })).toBeInTheDocument()
  })

  it('sends current groups for backend validation and reveals backend steps progressively only when correct', async () => {
    const correct: GroupValidationResponse = { outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }
    const fetchMock = mockFetch(jsonResponse(makeTenPlan), jsonResponse(correct))
    const user = await readyActivity()
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    expect(screen.queryByText(makeTenPlan.steps[0])).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Check groups' }))

    await screen.findAllByText(makeTenPlan.steps[0])
    expect(screen.queryByText(makeTenPlan.steps[1])).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/math/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'groups', first: 8, second: 5, group_a: 10, group_b: 3 }),
      signal: undefined,
    })
    await user.click(screen.getByRole('button', { name: 'Show next step' }))
    expect(screen.getAllByText(makeTenPlan.steps[1])).toHaveLength(2)
    expect(screen.queryByText(makeTenPlan.steps[2])).not.toBeInTheDocument()
  })

  it('does not reveal steps after an incorrect result and keeps the counter state', async () => {
    const incorrect: GroupValidationResponse = { outcome: 'incorrect', code: 'needs_more', strategy: 'make_ten' }
    mockFetch(jsonResponse(makeTenPlan), jsonResponse(incorrect))
    const user = await readyActivity()
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    expect(await screen.findByText('Try moving one counter at a time, then check again.')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group A, 9 counters' })).toBeInTheDocument()
    expect(screen.queryByText(makeTenPlan.steps[0])).not.toBeInTheDocument()
  })

  it('announces a counts_mismatch validation response and preserves counter positions', async () => {
    const countsMismatch: GroupValidationResponse = {
      outcome: 'incorrect',
      code: 'counts_mismatch',
      strategy: 'make_ten',
    }
    const fetchMock = mockFetch(jsonResponse(makeTenPlan), jsonResponse(countsMismatch))
    const user = await readyActivity()
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Check groups' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'The groups do not match the number of counters in the activity. Your counters are unchanged.',
    )
    expect(screen.getByRole('group', { name: 'Group A, 9 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 4 counters' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/math/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'groups', first: 8, second: 5, group_a: 9, group_b: 4 }),
      signal: undefined,
    })
  })

  it('treats not_applicable as a neutral outcome, not an incorrect answer', async () => {
    const notApplicable: GroupValidationResponse = {
      outcome: 'not_applicable',
      code: 'no_split_needed',
      strategy: 'make_ten',
    }
    mockFetch(jsonResponse(makeTenPlan), jsonResponse(notApplicable))
    const user = await readyActivity()
    await user.click(screen.getByRole('button', { name: 'Check groups' }))

    expect(await screen.findAllByText('This activity does not require a counter split.')).toHaveLength(2)
    expect(screen.queryByText('Try moving one counter at a time, then check again.')).not.toBeInTheDocument()
    expect(screen.queryByText(/not quite/i)).not.toBeInTheDocument()
    expect(screen.queryByText(makeTenPlan.steps[0])).not.toBeInTheDocument()
  })

  it('treats a validation server failure as retryable and preserves all activity positions', async () => {
    const fetchMock = mockFetch(jsonResponse(makeTenPlan), jsonResponse({}, false), jsonResponse({ outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }))
    const user = await readyActivity()
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    await screen.findAllByText(/service is unavailable/)
    expect(screen.getByRole('group', { name: 'Group A, 9 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 4 counters' })).toBeInTheDocument()
    expect(screen.queryByText(makeTenPlan.steps[0])).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry check' }))
    await screen.findAllByText(makeTenPlan.steps[0])
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('shows backend no-split explanation without offering counter movements', async () => {
    const plan: DecompositionResponse = {
      first: 8, second: 1, total: 9, strategy: 'sum_below_ten', swapped: false,
      start: null, other: null, moved: null, remainder: null,
      steps: ['8 plus 1 equals 9.'], reason: 'The total is less than ten, so no split is needed.',
    }
    mockFetch(jsonResponse(plan))
    await readyActivity()
    expect(screen.getByText(plan.reason as string)).toBeInTheDocument()
    expect(screen.getByText(plan.steps[0])).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Move one counter/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check groups' })).not.toBeInTheDocument()
  })

  it('offers retry after a decomposition failure without presenting it as an incorrect answer', async () => {
    mockFetch(jsonResponse({}, false), jsonResponse(makeTenPlan))
    const user = userEvent.setup()
    render(<MakeTenActivity onBack={vi.fn()} />)
    expect(await screen.findAllByText(/service is unavailable/)).toHaveLength(2)
    expect(screen.queryByText(/not quite/i)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry activity' }))
    expect(await screen.findByRole('group', { name: 'Group A, 8 counters' })).toBeInTheDocument()
  })

  it('announces meaningful activity updates politely and labels the ten-frame', async () => {
    mockFetch(jsonResponse(makeTenPlan))
    const user = await readyActivity()
    const frame = screen.getByRole('group', { name: 'Ten-frame, 8 of 10 spaces filled' })
    expect(frame.querySelectorAll(".counter-a")).toHaveLength(8)
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    expect(screen.getByRole('status')).toHaveTextContent(/Moved one counter/)
  })

  it('requests hint levels progressively with the current counter counts and does not disclose the answer', async () => {
    const hintOne = 'What could help Group A get closer to ten?'
    const hintTwo = 'Group A has two spaces left in the ten-frame.'
    const hintThree = 'Move one counter from Group B to Group A.'
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan),
      jsonResponse({ provider: 'demo', message: hintOne }),
      jsonResponse({ provider: 'demo', message: hintTwo }),
      jsonResponse({ provider: 'demo', message: hintThree }),
    )
    const user = await readyActivity()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('8 plus 5, find the total')).toHaveTextContent('8 + 5 = ?')
    expect(screen.queryByText('13')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Get hint 1' }))
    expect(await screen.findByText(hintOne)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/tutor/hint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first: 8, second: 5, level: 1, group_a: 8, group_b: 5 }),
      signal: undefined,
    })
    expect(screen.queryByText(makeTenPlan.steps[0])).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(`Hint 1. ${hintOne}`)

    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Get hint 2' }))
    expect(await screen.findByText(hintTwo)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/tutor/hint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first: 8, second: 5, level: 2, group_a: 9, group_b: 4 }),
      signal: undefined,
    })

    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Get hint 3' }))
    expect(await screen.findByText(hintThree)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/tutor/hint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first: 8, second: 5, level: 3, group_a: 10, group_b: 3 }),
      signal: undefined,
    })
    expect(screen.getByText('You have used all three hints.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Get hint|Retry hint/ })).not.toBeInTheDocument()
    expect(screen.queryByText(makeTenPlan.steps[0])).not.toBeInTheDocument()
    expect(screen.queryByText('13')).not.toBeInTheDocument()
  })

  it('completes 8 + 5 after progressive hints and continues to reveal verified steps', async () => {
    const correct: GroupValidationResponse = { outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }
    const messages = ['Notice ten.', 'Group A has one space left.', 'Move one counter from Group B.']
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan),
      ...messages.map((message) => jsonResponse({ provider: 'demo', message })),
      jsonResponse(correct),
    )
    const user = await readyActivity()

    await user.click(screen.getByRole('button', { name: 'Get hint 1' }))
    expect(await screen.findByText(messages[0])).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Get hint 2' }))
    expect(await screen.findByText(messages[1])).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Get hint 3' }))
    expect(await screen.findByText(messages[2])).toBeInTheDocument()

    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/tutor/hint', expect.objectContaining({
      body: JSON.stringify({ first: 8, second: 5, level: 1, group_a: 8, group_b: 5 }),
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/tutor/hint', expect.objectContaining({
      body: JSON.stringify({ first: 8, second: 5, level: 2, group_a: 9, group_b: 4 }),
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/tutor/hint', expect.objectContaining({
      body: JSON.stringify({ first: 8, second: 5, level: 3, group_a: 10, group_b: 3 }),
    }))
    expect(screen.queryByText(makeTenPlan.steps[0])).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    const stepsRegion = screen.getByRole('region', { name: 'Let\u2019s look at the steps' })
    expect(await within(stepsRegion).findByText(makeTenPlan.steps[0])).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group A, 10 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 3 counters' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show next step' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show next step' }))
    expect(await within(stepsRegion).findByText(makeTenPlan.steps[1])).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(5, '/api/math/validate', expect.objectContaining({
      body: JSON.stringify({ kind: 'groups', first: 8, second: 5, group_a: 10, group_b: 3 }),
    }))
  })

  it('retries a failed hint at the same level without advancing or changing counters', async () => {
    const hintMessage = 'What do you notice about ten?'
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan),
      jsonResponse({}, false),
      jsonResponse({ provider: 'demo', message: hintMessage }),
    )
    const user = await readyActivity()
    await user.click(screen.getByRole('button', { name: 'Get hint 1' }))
    expect(await screen.findAllByText(/Hint 1 could not be loaded/)).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Retry hint 1' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group A, 8 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 5 counters' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Get hint 2' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry hint 1' }))
    expect(await screen.findByText(hintMessage)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/tutor/hint', expect.objectContaining({
      body: JSON.stringify({ first: 8, second: 5, level: 1, group_a: 8, group_b: 5 }),
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/tutor/hint', expect.objectContaining({
      body: JSON.stringify({ first: 8, second: 5, level: 1, group_a: 8, group_b: 5 }),
    }))
    expect(screen.getByRole('button', { name: 'Get hint 2' })).toBeInTheDocument()
  })

  it('requests and displays the backend explanation using original operand order', async () => {
    const swappedPlan: DecompositionResponse = { ...makeTenPlan, first: 5, second: 8, swapped: true }
    const explanation = 'Start with 8. Move 2 from 5 to make ten, leaving 3.'
    const fetchMock = mockFetch(
      jsonResponse(swappedPlan),
      jsonResponse({ provider: 'demo', message: explanation }),
    )
    const user = await readyActivity()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Get explanation' }))

    expect(await screen.findByText(explanation)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/tutor/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first: 5, second: 8 }),
      signal: undefined,
    })
    expect(screen.getByRole('status')).toHaveTextContent(`Explanation. ${explanation}`)
  })

  it('supports requesting hints by keyboard with an accessible control name', async () => {
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan),
      jsonResponse({ provider: 'demo', message: 'Think about ten.' }),
    )
    const user = await readyActivity()
    for (let index = 0; index < 5; index += 1) await user.tab()
    const hintButton = screen.getByRole('button', { name: 'Get hint 1' })
    expect(hintButton).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(await screen.findByText('Think about ten.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('transfers from guided 8 + 5 to the backend 9 + 4 plan, validates movement and the final answer', async () => {
    const correct: GroupValidationResponse = { outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan), jsonResponse(correct), jsonResponse(transferPlan),
      jsonResponse(correct), jsonResponse({ outcome: 'correct', code: 'answer_correct', strategy: 'make_ten' }),
    )
    const user = await readyActivity()
    await reachTransfer(user)

    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/math/decompose', expect.objectContaining({
      body: JSON.stringify({ first: 9, second: 4 }),
    }))
    expect(screen.getByLabelText('9 plus 4, find the total')).toHaveTextContent('9 + 4 = ?')
    expect(screen.getByRole('group', { name: 'Group A, 9 counters' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    expect(screen.getByRole('group', { name: 'Group A, 10 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 3 counters' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    await screen.findByText(transferPlan.steps[0])
    expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/math/validate', expect.objectContaining({
      body: JSON.stringify({ kind: 'groups', first: 9, second: 4, group_a: 10, group_b: 3 }),
    }))

    await user.type(screen.getByRole('spinbutton', { name: 'Your answer for 9 + 4' }), '13')
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(await screen.findByText('Transfer completed independently.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(5, '/api/math/validate', expect.objectContaining({
      body: JSON.stringify({ kind: 'answer', first: 9, second: 4, value: 13 }),
    }))
  })

  it('enters 9 + 4 only after a moved and successfully validated 8 + 5 arrangement', async () => {
    const incorrect: GroupValidationResponse = { outcome: 'incorrect', code: 'needs_more', strategy: 'make_ten' }
    const correct: GroupValidationResponse = { outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan), jsonResponse(incorrect), jsonResponse(correct), jsonResponse(transferPlan),
    )
    const user = await readyActivity()
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    expect(await screen.findByText('Try moving one counter at a time, then check again.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try the 9 + 4 transfer activity' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Try one on your own.' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    expect(await screen.findByText(makeTenPlan.steps[0])).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show next step' }))
    await user.click(screen.getByRole('button', { name: 'Show next step' }))
    await user.click(screen.getByRole('button', { name: 'Try the 9 + 4 transfer activity' }))

    expect(await screen.findByRole('heading', { name: 'Try one on your own.' })).toBeInTheDocument()
    expect(screen.getByLabelText('9 plus 4, find the total')).toHaveTextContent('9 + 4 = ?')
    expect(screen.getByRole('group', { name: 'Group A, 9 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 4 counters' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/math/validate', expect.objectContaining({
      body: JSON.stringify({ kind: 'groups', first: 8, second: 5, group_a: 10, group_b: 3 }),
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/math/validate', expect.objectContaining({
      body: JSON.stringify({ kind: 'groups', first: 8, second: 5, group_a: 10, group_b: 3 }),
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/math/decompose', expect.objectContaining({
      body: JSON.stringify({ first: 9, second: 4 }),
    }))
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    expect(screen.getByRole('group', { name: 'Group A, 10 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 3 counters' })).toBeInTheDocument()
  })

  it('shows answer_incorrect feedback and lets the learner retry without losing valid 9 + 4 counters', async () => {
    const correctGroups: GroupValidationResponse = { outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan), jsonResponse(correctGroups), jsonResponse(transferPlan),
      jsonResponse(correctGroups),
      jsonResponse({ outcome: 'incorrect', code: 'answer_incorrect', strategy: 'make_ten' }),
      jsonResponse({ outcome: 'correct', code: 'answer_correct', strategy: 'make_ten' }),
    )
    const user = await readyActivity()
    await completePracticeAndEnterTransfer(user)
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    await screen.findByText(transferPlan.steps[0])

    const answerInput = screen.getByRole('spinbutton', { name: 'Your answer for 9 + 4' })
    await user.type(answerInput, '12')
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(await screen.findAllByText('That answer is not correct yet. You can try another total.')).not.toHaveLength(0)
    expect(screen.queryByText('Transfer completed independently.')).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group A, 10 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 3 counters' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(5, '/api/math/validate', expect.objectContaining({
      body: JSON.stringify({ kind: 'answer', first: 9, second: 4, value: 12 }),
    }))

    await user.clear(answerInput)
    await user.type(answerInput, '13')
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(await screen.findByText('Transfer completed independently.')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group A, 10 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 3 counters' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(6, '/api/math/validate', expect.objectContaining({
      body: JSON.stringify({ kind: 'answer', first: 9, second: 4, value: 13 }),
    }))
  })

  it('retries a failed explanation request and displays one successful explanation', async () => {
    const explanation = 'Start with 8. Move 2 from 5 to make ten, leaving 3.'
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan), jsonResponse({}, false),
      jsonResponse({ provider: 'demo', message: explanation }),
    )
    const user = await readyActivity()

    await user.click(screen.getByRole('button', { name: 'Get explanation' }))
    expect(await screen.findAllByText(/The explanation could not be loaded/)).toHaveLength(2)
    expect(screen.queryByRole('heading', { name: 'Explanation' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry explanation' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry explanation' }))
    expect(await screen.findByText(explanation)).toBeInTheDocument()
    expect(screen.getAllByText(explanation)).toHaveLength(1)
    expect(screen.queryByText(/The explanation could not be loaded/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Explanation' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry explanation' })).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/tutor/explain', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first: 8, second: 5 }), signal: undefined,
    })
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/tutor/explain', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first: 8, second: 5 }), signal: undefined,
    })
  })

  it('uses progressive transfer hints with current group counts and the explicit backend explanation', async () => {
    const correct: GroupValidationResponse = { outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }
    const hint = { provider: 'demo', message: 'Move 1 counter from Group B to Group A.' }
    const explanation = { provider: 'demo', message: 'Start with 9. Move 1 from 4 to make ten, leaving 3.' }
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan), jsonResponse(correct), jsonResponse(transferPlan),
      jsonResponse(hint), jsonResponse(explanation), jsonResponse(correct),
      jsonResponse({ outcome: 'correct', code: 'answer_correct', strategy: 'make_ten' }),
    )
    const user = await readyActivity()
    await reachTransfer(user)
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Get hint 1' }))
    expect(await screen.findByText(hint.message)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/tutor/hint', expect.objectContaining({
      body: JSON.stringify({ first: 9, second: 4, level: 1, group_a: 10, group_b: 3 }),
    }))
    await user.click(screen.getByRole('button', { name: 'Get explanation' }))
    expect(await screen.findByText(explanation.message)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(5, '/api/tutor/explain', expect.objectContaining({
      body: JSON.stringify({ first: 9, second: 4 }),
    }))
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    await screen.findByText(transferPlan.steps[0])
    await user.type(screen.getByRole('spinbutton', { name: 'Your answer for 9 + 4' }), '13')
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(await screen.findByText('Transfer completed with hints.')).toBeInTheDocument()
  })

  it('handles incorrect and not-applicable group validation neutrally during transfer', async () => {
    const correct: GroupValidationResponse = { outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }
    const incorrect: GroupValidationResponse = { outcome: 'incorrect', code: 'needs_more', strategy: 'make_ten' }
    const notApplicable: GroupValidationResponse = { outcome: 'not_applicable', code: 'no_split_needed', strategy: 'sum_below_ten' }
    mockFetch(jsonResponse(makeTenPlan), jsonResponse(correct), jsonResponse(transferPlan), jsonResponse(incorrect), jsonResponse(notApplicable))
    const user = await readyActivity()
    await reachTransfer(user)
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    expect(await screen.findByText('Try moving one counter at a time, then check again.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    expect(await screen.findAllByText('This activity does not require a counter split.')).not.toHaveLength(0)
    expect(screen.queryByText('Try moving one counter at a time, then check again.')).not.toBeInTheDocument()
  })

  it('retries transfer validation and answer checks after failure without changing counter positions', async () => {
    const correct: GroupValidationResponse = { outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }
    const fetchMock = mockFetch(
      jsonResponse(makeTenPlan), jsonResponse(correct), jsonResponse(transferPlan),
      jsonResponse({}, false), jsonResponse(correct), jsonResponse({}, false),
      jsonResponse({ outcome: 'correct', code: 'answer_correct', strategy: 'make_ten' }),
    )
    const user = await readyActivity()
    await reachTransfer(user)
    await user.click(screen.getByRole('button', { name: 'Move one counter to Group A' }))
    await user.click(screen.getByRole('button', { name: 'Check groups' }))
    expect(await screen.findAllByText(/service is unavailable/)).toHaveLength(2)
    expect(screen.getByRole('group', { name: 'Group A, 10 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 3 counters' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry check' }))
    await screen.findByText(transferPlan.steps[0])

    await user.type(screen.getByRole('spinbutton', { name: 'Your answer for 9 + 4' }), '13')
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(await screen.findAllByText(/Your answer has not been graded/)).not.toHaveLength(0)
    expect(screen.getByRole('group', { name: 'Group A, 10 counters' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group B, 3 counters' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry answer check' }))
    expect(await screen.findByText('Transfer completed independently.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(7)
  })

  it('supports keyboard movement, answer entry and polite transfer announcements', async () => {
    const correct: GroupValidationResponse = { outcome: 'correct', code: 'ten_complete', strategy: 'make_ten' }
    mockFetch(
      jsonResponse(makeTenPlan), jsonResponse(correct), jsonResponse(transferPlan), jsonResponse(correct),
      jsonResponse({ outcome: 'correct', code: 'answer_correct', strategy: 'make_ten' }),
    )
    const user = await readyActivity()
    await reachTransfer(user)
    const moveButton = screen.getByRole('button', { name: 'Move one counter to Group A' })
    moveButton.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent(/Moved one counter/)
    const checkButton = screen.getByRole('button', { name: 'Check groups' })
    checkButton.focus()
    await user.keyboard('{Enter}')
    await screen.findByText(transferPlan.steps[0])
    const input = screen.getByRole('spinbutton', { name: 'Your answer for 9 + 4' })
    await user.type(input, '13')
    input.focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByText(/Your answer is correct\. Transfer completed independently\./)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Group A, 10 counters' })).toBeInTheDocument()
  })
})
