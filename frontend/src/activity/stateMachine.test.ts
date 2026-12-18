import { describe, expect, it } from 'vitest'
import {
  createActivityState,
  transitionActivity,
  type ActivityPlan,
  type ActivityState,
} from './stateMachine'

const makeTenPlan: ActivityPlan = {
  first: 8,
  second: 5,
  swapped: false,
  start: 8,
  other: 5,
  moved: 2,
}

function expectStructuralInvariants(state: ActivityState) {
  expect(state.groupA + state.groupB).toBe(state.initialGroupA + state.initialGroupB)
  expect(state.groupA).toBeGreaterThanOrEqual(state.initialGroupA)
  expect(state.groupB).toBeGreaterThanOrEqual(0)
  expect(state.frameCount).toBeGreaterThanOrEqual(0)
  expect(state.frameCount).toBeLessThanOrEqual(10)
  expect(state.movesMade).toBeGreaterThanOrEqual(0)
  expect(state.movesMade).toBeLessThanOrEqual(state.permittedMoves)
}

describe('activity state machine', () => {
  it('initializes group positions from the verified make-ten plan', () => {
    const state = createActivityState(makeTenPlan)

    expect(state).toMatchObject({
      initialGroupA: 8,
      initialGroupB: 5,
      initialFrameCount: 8,
      permittedMoves: 2,
      groupA: 8,
      groupB: 5,
      frameCount: 8,
      movesMade: 0,
      undoStack: [],
    })
    expectStructuralInvariants(state)
  })

  it.each([0, 1])('rejects a no-split plan with moved=%i', (moved) => {
    expect(() =>
      createActivityState({
        first: 8,
        second: 1,
        swapped: false,
        start: null,
        other: null,
        moved,
      }),
    ).toThrow('No-split activity plans cannot permit counter movement.')
  })

  it('rejects a split plan with a null movement allowance', () => {
    expect(() =>
      createActivityState({ ...makeTenPlan, moved: null }),
    ).toThrow('Split activity plans require a non-negative integer movement allowance.')
  })

  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    'rejects a split plan with an invalid movement allowance (%s)',
    (moved) => {
      expect(() => createActivityState({ ...makeTenPlan, moved })).toThrow(
        'Split activity plans require a non-negative integer movement allowance.',
      )
    },
  )

  it('accepts a split plan with a zero movement allowance', () => {
    const state = createActivityState({ ...makeTenPlan, moved: 0 })

    expect(state.permittedMoves).toBe(0)
    expect(state.groupA).toBe(8)
    expect(state.groupB).toBe(5)
    expectStructuralInvariants(state)
  })

  it('uses the backend swap flag to orient starting positions', () => {
    const state = createActivityState({
      first: 5,
      second: 8,
      swapped: true,
      start: 8,
      other: 5,
      moved: 2,
    })

    expect(state.groupA).toBe(8)
    expect(state.groupB).toBe(5)
    expectStructuralInvariants(state)
  })

  it('moves one counter from group B into group A without mutating the old state', () => {
    const initial = createActivityState(makeTenPlan)
    const result = transitionActivity(initial, { type: 'move-one-to-group-a' })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.state).not.toBe(initial)
    expect(result.state).toMatchObject({ groupA: 9, groupB: 4, frameCount: 9, movesMade: 1 })
    expect(initial).toMatchObject({ groupA: 8, groupB: 5, frameCount: 8, movesMade: 0 })
    expectStructuralInvariants(result.state)
    expectStructuralInvariants(initial)
  })

  it('allows only the movement count supplied by the backend plan', () => {
    const state = createActivityState({ ...makeTenPlan, moved: 1 })
    const firstMove = transitionActivity(state, { type: 'move-one-to-group-a' })
    expect(firstMove.ok).toBe(true)
    if (!firstMove.ok) return

    const exhausted = firstMove.state
    const rejected = transitionActivity(exhausted, { type: 'move-one-to-group-a' })

    expect(rejected).toEqual({
      ok: false,
      state: exhausted,
      reason: 'movement-limit-reached',
    })
    expect(rejected.state).toBe(exhausted)
    expectStructuralInvariants(exhausted)
  })

  it('prevents movement past the ten-frame capacity', () => {
    const state = createActivityState({ ...makeTenPlan, start: 9, other: 2, moved: 2 })
    const firstMove = transitionActivity(state, { type: 'move-one-to-group-a' })
    expect(firstMove.ok).toBe(true)
    if (!firstMove.ok) return

    const fullFrame = firstMove.state
    const rejected = transitionActivity(fullFrame, { type: 'move-one-to-group-a' })

    expect(rejected).toEqual({ ok: false, state: fullFrame, reason: 'frame-full' })
    expect(rejected.state).toBe(fullFrame)
    expectStructuralInvariants(fullFrame)
  })

  it('rejects a move from an empty group B without changing state', () => {
    const state = createActivityState({
      first: 0,
      second: 0,
      swapped: false,
      start: null,
      other: null,
      moved: null,
    })
    const result = transitionActivity(state, { type: 'move-one-to-group-a' })

    expect(result).toEqual({ ok: false, state, reason: 'source-empty' })
    expect(result.state).toBe(state)
    expectStructuralInvariants(state)
  })

  it('initializes no-split plans and rejects movement when the source has counters', () => {
    const state = createActivityState({
      first: 1,
      second: 8,
      swapped: true,
      start: null,
      other: null,
      moved: null,
    })
    const result = transitionActivity(state, { type: 'move-one-to-group-a' })

    expect(state).toMatchObject({
      initialGroupA: 8,
      initialGroupB: 1,
      permittedMoves: 0,
      groupA: 8,
      groupB: 1,
      frameCount: 8,
    })
    expect(result).toEqual({ ok: false, state, reason: 'movement-not-permitted' })
    expect(result.state).toBe(state)
    expectStructuralInvariants(state)
  })

  it('keeps a no-split starting group larger than ten out of the frame capacity', () => {
    const state = createActivityState({
      first: 20,
      second: 20,
      swapped: false,
      start: null,
      other: null,
      moved: null,
    })

    expect(state.groupA).toBe(20)
    expect(state.frameCount).toBe(10)
    expectStructuralInvariants(state)
  })

  it('undoes the most recent successful forward move and restores its snapshot', () => {
    const initial = createActivityState(makeTenPlan)
    const firstMove = transitionActivity(initial, { type: 'move-one-to-group-a' })
    expect(firstMove.ok).toBe(true)
    if (!firstMove.ok) return
    const secondMove = transitionActivity(firstMove.state, { type: 'move-one-to-group-a' })
    expect(secondMove.ok).toBe(true)
    if (!secondMove.ok) return

    const undone = transitionActivity(secondMove.state, { type: 'undo' })

    expect(undone.ok).toBe(true)
    if (!undone.ok) return
    expect(undone.state).toMatchObject({ groupA: 9, groupB: 4, frameCount: 9, movesMade: 1 })
    expect(undone.state.undoStack).toHaveLength(1)
    expectStructuralInvariants(undone.state)
  })

  it('rejects undo when there has been no successful move', () => {
    const state = createActivityState(makeTenPlan)
    const result = transitionActivity(state, { type: 'undo' })

    expect(result).toEqual({ ok: false, state, reason: 'nothing-to-undo' })
    expect(result.state).toBe(state)
    expectStructuralInvariants(state)
  })

  it('resets positions and clears undo history', () => {
    const initial = createActivityState(makeTenPlan)
    const firstMove = transitionActivity(initial, { type: 'move-one-to-group-a' })
    expect(firstMove.ok).toBe(true)
    if (!firstMove.ok) return
    const secondMove = transitionActivity(firstMove.state, { type: 'move-one-to-group-a' })
    expect(secondMove.ok).toBe(true)
    if (!secondMove.ok) return

    const reset = transitionActivity(secondMove.state, { type: 'reset' })

    expect(reset.ok).toBe(true)
    if (!reset.ok) return
    expect(reset.state).toMatchObject({
      groupA: 8,
      groupB: 5,
      frameCount: 8,
      movesMade: 0,
      undoStack: [],
    })
    expectStructuralInvariants(reset.state)
  })

  it('can reset after an undo and does not retain stale history', () => {
    const initial = createActivityState(makeTenPlan)
    const firstMove = transitionActivity(initial, { type: 'move-one-to-group-a' })
    expect(firstMove.ok).toBe(true)
    if (!firstMove.ok) return
    const undone = transitionActivity(firstMove.state, { type: 'undo' })
    expect(undone.ok).toBe(true)
    if (!undone.ok) return

    const reset = transitionActivity(undone.state, { type: 'reset' })

    expect(reset.ok).toBe(true)
    if (!reset.ok) return
    expect(reset.state.undoStack).toEqual([])
    expect(reset.state.movesMade).toBe(0)
    expectStructuralInvariants(reset.state)
  })
})
