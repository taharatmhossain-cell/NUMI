export type MathStrategy =
  | 'make_ten'
  | 'sum_below_ten'
  | 'total_is_ten'
  | 'larger_addend_at_or_above_ten'

export interface DecompositionResponse {
  first: number
  second: number
  total: number
  strategy: MathStrategy
  swapped: boolean
  start: number | null
  other: number | null
  moved: number | null
  remainder: number | null
  steps: string[]
  reason: string | null
}

export interface GroupValidationResponse {
  outcome: 'correct' | 'incorrect' | 'not_applicable'
  code:
    | 'counts_mismatch'
    | 'no_split_needed'
    | 'ten_complete'
    | 'needs_more'
    | 'over_ten'
    | 'answer_correct'
    | 'answer_incorrect'
  strategy: MathStrategy
}

export interface GroupsValidationRequest {
  kind: 'groups'
  first: number
  second: number
  group_a: number
  group_b: number
}

export interface AnswerValidationRequest {
  kind: 'answer'
  first: number
  second: number
  value: number
}

export interface TutorResponse {
  provider: string
  message: string
}

export interface TutorHintRequest {
  first: number
  second: number
  level: 1 | 2 | 3
  group_a: number
  group_b: number
}

function apiUrl(path: string): string {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
  return `${baseUrl}${path}`
}

async function postJson<TResponse>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<TResponse> {
  const response = await fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })

  if (!response.ok) {
    throw new Error(`Math service request failed with status ${response.status}.`)
  }

  return (await response.json()) as TResponse
}

export function fetchDecomposition(
  first: number,
  second: number,
  signal?: AbortSignal,
): Promise<DecompositionResponse> {
  return postJson<DecompositionResponse>('/api/math/decompose', { first, second }, signal)
}

export function validateGroups(
  request: GroupsValidationRequest,
): Promise<GroupValidationResponse> {
  return postJson<GroupValidationResponse>('/api/math/validate', request)
}

export function validateAnswer(
  request: AnswerValidationRequest,
): Promise<GroupValidationResponse> {
  return postJson<GroupValidationResponse>('/api/math/validate', request)
}

export function fetchTutorHint(request: TutorHintRequest): Promise<TutorResponse> {
  return postJson<TutorResponse>('/api/tutor/hint', request)
}

export function fetchTutorExplanation(first: number, second: number): Promise<TutorResponse> {
  return postJson<TutorResponse>('/api/tutor/explain', { first, second })
}
