import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, calculate } from './api.ts'
import type { Calculation } from './api.ts'
import {
  errorResponse,
  holdNextRequest,
  jsonResponse,
  resultResponse,
  sentRequests,
  stubFetch,
} from './test/fetchMock.ts'
import type { FetchMock } from './test/fetchMock.ts'

let fetchMock: FetchMock

beforeEach(() => {
  fetchMock = stubFetch()
})

/** Runs a calculation that is expected to fail and returns the ApiError. */
async function failure(calculation: Calculation = { operation: 'add', a: 2, b: 3 }): Promise<ApiError> {
  const error = await calculate(calculation).then(
    () => {
      throw new Error('the calculation unexpectedly succeeded')
    },
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('calculate: the request', () => {
  it.each<[Calculation, string, unknown]>([
    [{ operation: 'add', a: 2, b: 3 }, '/api/add', { a: 2, b: 3 }],
    [{ operation: 'subtract', a: 5, b: 8 }, '/api/subtract', { a: 5, b: 8 }],
    [{ operation: 'multiply', a: 4, b: 2.5 }, '/api/multiply', { a: 4, b: 2.5 }],
    [{ operation: 'divide', a: 7, b: 2 }, '/api/divide', { a: 7, b: 2 }],
    [{ operation: 'power', a: 2, b: 10 }, '/api/power', { a: 2, b: 10 }],
    [{ operation: 'percentage', a: 200, b: 15 }, '/api/percentage', { a: 200, b: 15 }],
    [{ operation: 'sqrt', value: 9 }, '/api/sqrt', { value: 9 }],
  ])('sends %j as a JSON POST to %s', async (calculation, path, body) => {
    fetchMock.mockResolvedValueOnce(resultResponse(1))

    await calculate(calculation)

    expect(sentRequests(fetchMock)).toEqual([
      {
        url: `http://localhost:8080${path}`,
        method: 'POST',
        contentType: 'application/json',
        body,
        signal: expect.any(AbortSignal),
      },
    ])
  })

  it('does not put the operation name in the body', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(1))

    await calculate({ operation: 'add', a: 2, b: 3 })

    expect(sentRequests(fetchMock)[0].body).not.toHaveProperty('operation')
  })

  it('sends negative, decimal and very large numbers unchanged', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(1))

    await calculate({ operation: 'multiply', a: -0.5, b: 1e308 })

    expect(sentRequests(fetchMock)[0].body).toEqual({ a: -0.5, b: 1e308 })
  })

  it('uses VITE_API_BASE_URL as the backend address when it is set', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://calculator.example.test')
    vi.resetModules()
    const reloaded = await import('./api.ts')
    fetchMock.mockResolvedValueOnce(resultResponse(1))

    await reloaded.calculate({ operation: 'sqrt', value: 9 })

    expect(sentRequests(fetchMock)[0].url).toBe('https://calculator.example.test/api/sqrt')
  })
})

describe('calculate: successful responses', () => {
  it.each([5, -3, 0, 0.333333333333333, 1.7976931348623157e308])(
    'returns the result %d sent by the backend',
    async (result) => {
      fetchMock.mockResolvedValueOnce(resultResponse(result))

      await expect(calculate({ operation: 'add', a: 2, b: 3 })).resolves.toBe(result)
    },
  )
})

describe('calculate: errors returned by the backend', () => {
  it.each([
    [422, 'division_by_zero', 'division by zero is not allowed'],
    [422, 'negative_square_root', 'square root of a negative number is not a real number'],
    [422, 'undefined_result', 'the result is not a real number'],
    [422, 'result_out_of_range', 'the result is too large to be represented'],
    [400, 'invalid_field', 'field "a" must be a number'],
    [400, 'missing_field', 'field "b" is required and must be a number'],
    [404, 'not_found', 'no such endpoint'],
    [405, 'method_not_allowed', 'this endpoint only accepts POST'],
    [413, 'request_too_large', 'request body must not exceed 1048576 bytes'],
    [500, 'internal_error', 'the calculation failed unexpectedly'],
  ])('turns a %d %s response into an ApiError', async (status, code, message) => {
    fetchMock.mockResolvedValueOnce(errorResponse(status, code, message))

    const error = await failure()

    expect(error).toMatchObject({ name: 'ApiError', code, message, status })
  })
})

describe('calculate: responses that cannot be used', () => {
  it.each<[string, Response]>([
    ['a body that is not JSON', new Response('this is not json', { status: 200 })],
    ['an empty body', new Response('', { status: 200 })],
    ['a body without a result', jsonResponse(200, { answer: 5 })],
    ['a result that is text', jsonResponse(200, { result: '5' })],
    ['a result that is null', jsonResponse(200, { result: null })],
    ['a body that is null', jsonResponse(200, null)],
    ['a body that is a bare number', jsonResponse(200, 5)],
  ])('rejects a successful response with %s', async (_description, response) => {
    fetchMock.mockResolvedValueOnce(response)

    const error = await failure()

    expect(error.code).toBe(ApiError.INVALID_RESPONSE)
  })

  it.each<[string, Response]>([
    ['an HTML body', new Response('<html>Bad Gateway</html>', { status: 502 })],
    ['a JSON body without an error', jsonResponse(500, { detail: 'oops' })],
    ['an error that is not an object', jsonResponse(400, { error: 'bad request' })],
    ['an error without a message', jsonResponse(400, { error: { code: 'invalid_field' } })],
    ['an error without a code', jsonResponse(400, { error: { message: 'bad request' } })],
  ])('rejects a failed response with %s', async (_description, response) => {
    fetchMock.mockResolvedValueOnce(response)

    const error = await failure()

    expect(error.code).toBe(ApiError.INVALID_RESPONSE)
  })

  it('keeps the HTTP status of an unusable response', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(500, { detail: 'oops' }))

    expect((await failure()).status).toBe(500)
  })
})

describe('calculate: requests that get no answer', () => {
  it('reports a network error when the backend cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    const error = await failure()

    expect(error).toMatchObject({ code: ApiError.NETWORK_ERROR, status: null })
  })

  it('gives every request a ten second time limit', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    fetchMock.mockResolvedValueOnce(resultResponse(1))

    await calculate({ operation: 'add', a: 2, b: 3 })

    expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000)
  })

  it.each([
    ['without a caller signal', undefined],
    ['with a caller signal', new AbortController().signal],
  ])('reports a timeout when the time limit passes (%s)', async (_description, callerSignal) => {
    const timer = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timer.signal)
    holdNextRequest(fetchMock)

    const pending = calculate({ operation: 'add', a: 2, b: 3 }, callerSignal)
    timer.abort(new DOMException('The operation timed out.', 'TimeoutError'))

    await expect(pending).rejects.toMatchObject({
      name: 'ApiError',
      code: ApiError.TIMEOUT,
      status: null,
    })
  })

  it('stops the request when the caller aborts, and passes the abort on as it is', async () => {
    const caller = new AbortController()
    holdNextRequest(fetchMock)

    const pending = calculate({ operation: 'add', a: 2, b: 3 }, caller.signal)
    caller.abort()

    const reason = await pending.catch((error: unknown) => error)
    expect(reason).not.toBeInstanceOf(ApiError)
    expect(reason).toMatchObject({ name: 'AbortError' })
    expect(sentRequests(fetchMock)[0].signal?.aborted).toBe(true)
  })
})
