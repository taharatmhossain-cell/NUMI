/** The subset of the backend's verified decomposition response used by M4. */
export interface ActivityPlan {
  readonly first: number
  readonly second: number
  readonly swapped: boolean
  readonly start: number | null
  readonly other: number | null
  readonly moved: number | null
}

interface PositionSnapshot {
  readonly groupA: number
  readonly groupB: number
  readonly frameCount: number
  readonly movesMade: number
}

export interface ActivityState extends PositionSnapshot {
  readonly initialGroupA: number
  readonly initialGroupB: number
  readonly initialFrameCount: number
  readonly permittedMoves: number
  readonly undoStack: readonly PositionSnapshot[]
}

export type ActivityAction =
  | { readonly type: 'move-one-to-group-a' }
  | { readonly type: 'undo' }
  | { readonly type: 'reset' }

export type TransitionResult =
  | { readonly ok: true; readonly state: ActivityState }
  | {
      readonly ok: false
      readonly state: ActivityState
      readonly reason:
        | 'source-empty'
        | 'frame-full'
        | 'movement-not-permitted'
        | 'movement-limit-reached'
        | 'nothing-to-undo'
    }

const TEN_FRAME_CAPACITY = 10

function isNonNegativeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0
}

/** Initialize counter positions using only values supplied by the backend plan. */
export function createActivityState(plan: ActivityPlan): ActivityState {
  if (
    !isNonNegativeInteger(plan.first) ||
    !isNonNegativeInteger(plan.second) ||
    typeof plan.swapped !== 'boolean'
  ) {
    throw new TypeError('Activity plan has invalid starting positions.')
  }

  const hasStart = plan.start !== null
  const hasOther = plan.other !== null
  if (hasStart !== hasOther) {
    throw new TypeError('Activity plan must provide both start and other, or neither.')
  }
  if (hasStart && (plan.moved === null || !isNonNegativeInteger(plan.moved))) {
    throw new TypeError('Split activity plans require a non-negative integer movement allowance.')
  }
  if (!hasStart && plan.moved !== null) {
    throw new TypeError('No-split activity plans cannot permit counter movement.')
  }

  let initialGroupA: number
  let initialGroupB: number
  if (hasStart && hasOther) {
    initialGroupA = plan.start as number
    initialGroupB = plan.other as number
    if (!isNonNegativeInteger(initialGroupA) || !isNonNegativeInteger(initialGroupB)) {
      throw new TypeError('Activity plan has invalid group positions.')
    }
  } else {
    initialGroupA = plan.swapped ? plan.second : plan.first
    initialGroupB = plan.swapped ? plan.first : plan.second
  }

  const permittedMoves = plan.moved ?? 0
  const initialFrameCount = Math.min(initialGroupA, TEN_FRAME_CAPACITY)

  return {
    initialGroupA,
    initialGroupB,
    initialFrameCount,
    permittedMoves,
    groupA: initialGroupA,
    groupB: initialGroupB,
    frameCount: initialFrameCount,
    movesMade: 0,
    undoStack: [],
  }
}

/** Apply one forward transfer, undo, or reset without mutating the input state. */
export function transitionActivity(
  state: ActivityState,
  action: ActivityAction,
): TransitionResult {
  switch (action.type) {
    case 'move-one-to-group-a':
      return moveOneToGroupA(state)
    case 'undo':
      return undoLastMove(state)
    case 'reset':
      return {
        ok: true,
        state: {
          ...state,
          groupA: state.initialGroupA,
          groupB: state.initialGroupB,
          frameCount: state.initialFrameCount,
          movesMade: 0,
          undoStack: [],
        },
      }
  }
}

function moveOneToGroupA(state: ActivityState): TransitionResult {
  if (state.groupB <= 0) {
    return { ok: false, state, reason: 'source-empty' }
  }
  if (state.frameCount >= TEN_FRAME_CAPACITY) {
    return { ok: false, state, reason: 'frame-full' }
  }
  if (state.permittedMoves === 0) {
    return { ok: false, state, reason: 'movement-not-permitted' }
  }
  if (state.movesMade >= state.permittedMoves) {
    return { ok: false, state, reason: 'movement-limit-reached' }
  }

  const previous: PositionSnapshot = {
    groupA: state.groupA,
    groupB: state.groupB,
    frameCount: state.frameCount,
    movesMade: state.movesMade,
  }

  return {
    ok: true,
    state: {
      ...state,
      groupA: state.groupA + 1,
      groupB: state.groupB - 1,
      frameCount: state.frameCount + 1,
      movesMade: state.movesMade + 1,
      undoStack: [...state.undoStack, previous],
    },
  }
}

function undoLastMove(state: ActivityState): TransitionResult {
  const previous = state.undoStack.at(-1)
  if (!previous) {
    return { ok: false, state, reason: 'nothing-to-undo' }
  }

  return {
    ok: true,
    state: {
      ...state,
      ...previous,
      undoStack: state.undoStack.slice(0, -1),
    },
  }
}
