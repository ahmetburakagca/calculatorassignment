// Helpers for replacing the browser's fetch in tests, so that no test needs a
// running backend and every request the app sends can be inspected.
import { vi } from 'vitest'

export type FetchMock = ReturnType<typeof vi.fn<typeof fetch>>

/** Replaces the global fetch for the current test and returns the mock. */
export function stubFetch(): FetchMock {
  const mock = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', mock)
  return mock
}

/** A response shaped like the ones the backend sends. */
export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const resultResponse = (result: number) => jsonResponse(200, { result })

export const errorResponse = (status: number, code: string, message: string) =>
  jsonResponse(status, { error: { code, message } })

export type SentRequest = {
  url: string
  method: string | undefined
  contentType: string | null
  body: unknown
  signal: AbortSignal | null | undefined
}

/** Every request the app has sent through the mock, in order. */
export function sentRequests(mock: FetchMock): SentRequest[] {
  return mock.mock.calls.map(([url, init]) => ({
    url: String(url),
    method: init?.method,
    contentType: new Headers(init?.headers).get('Content-Type'),
    body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
    signal: init?.signal,
  }))
}

/**
 * Makes the next request stay open until the test settles it. Like the real
 * fetch, it rejects as soon as the request is aborted.
 */
export function holdNextRequest(mock: FetchMock) {
  let respond!: (response: Response) => void
  let fail!: (reason: unknown) => void

  mock.mockImplementationOnce(
    (_url, init) =>
      new Promise<Response>((resolve, reject) => {
        respond = resolve
        fail = reject
        const signal = init?.signal
        if (signal?.aborted) {
          reject(signal.reason)
        }
        signal?.addEventListener('abort', () => reject(signal.reason))
      }),
  )

  return {
    respond: (response: Response) => respond(response),
    fail: (reason: unknown) => fail(reason),
  }
}
