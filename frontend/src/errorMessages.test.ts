import { describe, expect, it } from 'vitest'
import { ApiError } from './api.ts'
import { describeError } from './errorMessages.ts'

describe('describeError', () => {
  it.each([
    ['division_by_zero', "You can't divide by zero."],
    ['negative_square_root', "The square root of a negative number isn't a real number."],
    ['undefined_result', 'This calculation has no real-number answer.'],
    ['result_out_of_range', 'The result is too large or too small to display.'],
  ])('explains the backend error %s in its own words', (code, message) => {
    const error = new ApiError(code, 'text sent by the backend', 422)

    expect(describeError(error)).toBe(message)
  })

  it.each([
    [ApiError.NETWORK_ERROR, "Couldn't reach the calculator service. Check your connection and try again."],
    [ApiError.TIMEOUT, 'The calculator service took too long to respond. Please try again.'],
    [ApiError.INVALID_RESPONSE, 'The calculator service sent an unexpected response. Please try again.'],
  ])('explains the failed request %s', (code, message) => {
    expect(describeError(new ApiError(code, 'internal detail'))).toBe(message)
  })

  it("shows the backend's message for a code it does not know", () => {
    const error = new ApiError('brand_new_code', 'a message only the backend knows', 400)

    expect(describeError(error)).toBe('a message only the backend knows')
  })

  it.each([
    ['a plain error', new Error('boom')],
    ['a string', 'boom'],
    ['nothing', undefined],
  ])('falls back to a general message for %s', (_description, thrown) => {
    expect(describeError(thrown)).toBe('Something went wrong. Please try again.')
  })
})
