// Turns a failed calculation into a sentence for the user.

import { ApiError } from './api.ts'

const MESSAGES: Record<string, string> = {
  // The backend could not calculate an answer.
  division_by_zero: "You can't divide by zero.",
  negative_square_root: "The square root of a negative number isn't a real number.",
  undefined_result: 'This calculation has no real-number answer.',
  result_out_of_range: 'The result is too large or too small to display.',

  // The request did not produce a usable answer.
  [ApiError.NETWORK_ERROR]:
    "Couldn't reach the calculator service. Check your connection and try again.",
  [ApiError.TIMEOUT]: 'The calculator service took too long to respond. Please try again.',
  [ApiError.INVALID_RESPONSE]:
    'The calculator service sent an unexpected response. Please try again.',
}

const FALLBACK = 'Something went wrong. Please try again.'

export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    // For a code this file does not know, the backend's own message is the
    // most specific thing available.
    return MESSAGES[error.code] ?? error.message
  }
  return FALLBACK
}
