// All communication with the Go backend lives in this file.
// Components call calculate() and never build requests themselves.

// Base URL of the Go backend. Override with VITE_API_BASE_URL in a .env file.
const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'

const REQUEST_TIMEOUT_MS = 10_000

export type BinaryOperation =
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'divide'
  | 'power'
  | 'percentage'

export type UnaryOperation = 'sqrt'

export type Operation = BinaryOperation | UnaryOperation

/** One calculation for the backend to perform. */
export type Calculation =
  | { operation: BinaryOperation; a: number; b: number }
  | { operation: UnaryOperation; value: number }

/**
 * A failed request. `code` is either an error code sent by the backend
 * (for example `division_by_zero`) or one of the codes below, which describe
 * failures that happen before a usable answer arrives.
 */
export class ApiError extends Error {
  static readonly NETWORK_ERROR = 'network_error'
  static readonly TIMEOUT = 'timeout'
  static readonly INVALID_RESPONSE = 'invalid_response'

  readonly code: string
  /** HTTP status of the response, or null when no response arrived. */
  readonly status: number | null

  constructor(code: string, message: string, status: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

/**
 * Asks the backend to perform a calculation and returns its result.
 * Rejects with an ApiError on any failure. If the caller aborts `signal`,
 * the rejection is the abort itself.
 */
export async function calculate(
  calculation: Calculation,
  signal?: AbortSignal,
): Promise<number> {
  const { operation, ...operands } = calculation
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS)

  let response: Response
  let body: unknown
  try {
    response = await fetch(`${API_BASE_URL}/api/${operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(operands),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    body = await response.json()
  } catch (error) {
    if (signal?.aborted) {
      throw error
    }
    if (timeout.aborted) {
      throw new ApiError(ApiError.TIMEOUT, 'The request timed out.')
    }
    if (error instanceof SyntaxError) {
      throw new ApiError(
        ApiError.INVALID_RESPONSE,
        'The response was not valid JSON.',
      )
    }
    throw new ApiError(ApiError.NETWORK_ERROR, 'The backend could not be reached.')
  }

  if (response.ok) {
    if (isRecord(body) && typeof body.result === 'number' && Number.isFinite(body.result)) {
      return body.result
    }
    throw new ApiError(
      ApiError.INVALID_RESPONSE,
      'The response did not contain a result.',
      response.status,
    )
  }

  if (
    isRecord(body) &&
    isRecord(body.error) &&
    typeof body.error.code === 'string' &&
    typeof body.error.message === 'string'
  ) {
    throw new ApiError(body.error.code, body.error.message, response.status)
  }

  throw new ApiError(
    ApiError.INVALID_RESPONSE,
    `The backend answered with status ${response.status}.`,
    response.status,
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
