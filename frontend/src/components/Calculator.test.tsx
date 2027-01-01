import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  errorResponse,
  holdNextRequest,
  jsonResponse,
  resultResponse,
  sentRequests,
  stubFetch,
} from '../test/fetchMock.ts'
import type { FetchMock } from '../test/fetchMock.ts'
import Calculator from './Calculator.tsx'

const HINT = 'Enter your numbers and press Calculate.'

let fetchMock: FetchMock

beforeEach(() => {
  fetchMock = stubFetch()
})

// ---------- what the user sees ----------

const operation = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name })
const field = (label: string) => screen.getByRole<HTMLInputElement>('textbox', { name: label })
const submitButton = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Calculat/ })
const resultPanel = () => screen.getByRole('region', { name: 'Result' })

const fieldLabels = () =>
  screen.getAllByRole<HTMLInputElement>('textbox').map((input) => input.labels?.[0]?.textContent)

/** The validation message attached to an input, if any. */
function fieldError(label: string): string | null {
  const input = field(label)
  const describedBy = input.getAttribute('aria-describedby')
  const message = describedBy ? document.getElementById(describedBy)?.textContent : null
  // A message must come with the invalid state, and the other way round.
  expect(input.getAttribute('aria-invalid') === 'true').toBe(Boolean(message))
  return message ?? null
}

/** What the result area shows: a result, an error, or a neutral message. */
function shown() {
  const panel = resultPanel()
  return {
    status: panel.dataset.status,
    expression: panel.querySelector('.result-expression')?.textContent ?? null,
    value: panel.querySelector('output')?.textContent ?? null,
    error: panel.querySelector('[role=alert]')?.textContent ?? null,
    hint: panel.querySelector('.result-hint')?.textContent ?? null,
  }
}

const success = (expression: string, value: string) => ({
  status: 'success',
  expression: `${expression} =`,
  value,
  error: null,
  hint: null,
})
const failure = (message: string) => ({ status: 'error', expression: null, value: null, error: message, hint: null })
const idle = { status: 'idle', expression: null, value: null, error: null, hint: HINT }
const loading = { status: 'loading', expression: null, value: null, error: null, hint: 'Calculating…' }

// ---------- what the user does ----------

/** Chooses an operation, fills the inputs in order and presses Calculate. */
async function calculateWith(operationName: string, ...texts: string[]) {
  const user = userEvent.setup()
  render(<Calculator />)

  await user.click(operation(operationName))
  const inputs = screen.getAllByRole('textbox')
  for (const [index, text] of texts.entries()) {
    if (text !== '') {
      await user.type(inputs[index], text)
    }
  }
  await user.click(submitButton())

  return user
}

/** Waits for the answer to the request in flight to reach the screen. */
const settled = () => waitFor(() => expect(shown().status).not.toBe('loading'))

describe('Calculator: first render', () => {
  it('offers the seven operations and starts on addition', () => {
    render(<Calculator />)

    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual([
      'add',
      'subtract',
      'multiply',
      'divide',
      'power',
      'sqrt',
      'percentage',
    ])
    expect(operation('Add').checked).toBe(true)
    expect(fieldLabels()).toEqual(['First number', 'Second number'])
    expect(shown()).toEqual(idle)
  })

  it('sends nothing until the user asks for a calculation', async () => {
    const user = userEvent.setup()
    render(<Calculator />)

    await user.type(field('First number'), '2')
    await user.click(operation('Divide'))

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['Add', ['First number', 'Second number']],
    ['Subtract', ['First number', 'Second number']],
    ['Multiply', ['First number', 'Second number']],
    ['Divide', ['Dividend', 'Divisor']],
    ['Power', ['Base', 'Exponent']],
    ['Percentage', ['Number', 'Percent']],
    ['Square root', ['Number']],
  ])('labels the inputs for %s', async (name, labels) => {
    const user = userEvent.setup()
    render(<Calculator />)

    await user.click(operation(name))

    expect(operation(name).checked).toBe(true)
    expect(fieldLabels()).toEqual(labels)
  })
})

describe('Calculator: successful calculations', () => {
  it.each([
    ['Add', ['2', '3'], '/api/add', { a: 2, b: 3 }, 5, '2 + 3', '5'],
    ['Subtract', ['5', '8'], '/api/subtract', { a: 5, b: 8 }, -3, '5 − 8', '-3'],
    ['Multiply', ['4', '2.5'], '/api/multiply', { a: 4, b: 2.5 }, 10, '4 × 2.5', '10'],
    ['Divide', ['7', '2'], '/api/divide', { a: 7, b: 2 }, 3.5, '7 ÷ 2', '3.5'],
    ['Power', ['2', '10'], '/api/power', { a: 2, b: 10 }, 1024, '2 ^ 10', '1024'],
    ['Percentage', ['200', '15'], '/api/percentage', { a: 200, b: 15 }, 30, '15% of 200', '30'],
    ['Square root', ['9'], '/api/sqrt', { value: 9 }, 3, '√9', '3'],
  ])(
    '%s sends the numbers to the backend and shows its result',
    async (name, texts, path, body, result, expression, value) => {
      fetchMock.mockResolvedValueOnce(resultResponse(result))

      await calculateWith(name, ...texts)
      await settled()

      expect(sentRequests(fetchMock)).toEqual([
        {
          url: `http://localhost:8080${path}`,
          method: 'POST',
          contentType: 'application/json',
          body,
          signal: expect.any(AbortSignal),
        },
      ])
      expect(shown()).toEqual(success(expression, value))
    },
  )

  it('shows whatever the backend answers rather than working it out itself', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(999))

    await calculateWith('Add', '2', '3')
    await settled()

    expect(shown()).toEqual(success('2 + 3', '999'))
  })

  it('accepts a comma as the decimal separator', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(0.3))

    await calculateWith('Add', '0,1', '0,2')
    await settled()

    expect(sentRequests(fetchMock)[0].body).toEqual({ a: 0.1, b: 0.2 })
    expect(shown()).toEqual(success('0.1 + 0.2', '0.3'))
  })

  it('sends negative numbers and shows them in brackets', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(5))

    await calculateWith('Subtract', '2', '-3')
    await settled()

    expect(sentRequests(fetchMock)[0].body).toEqual({ a: 2, b: -3 })
    expect(shown()).toEqual(success('2 − (-3)', '5'))
  })

  it('shows very large results in full', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(1.7976931348623157e308))

    await calculateWith('Add', '1.7976931348623157e308', '0')
    await settled()

    expect(shown().value).toBe('1.7976931348623157e+308')
  })

  it('submits when Enter is pressed in an input', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(3))
    const user = userEvent.setup()
    render(<Calculator />)

    await user.click(operation('Square root'))
    await user.type(field('Number'), '9{Enter}')
    await settled()

    expect(sentRequests(fetchMock)[0].body).toEqual({ value: 9 })
    expect(shown()).toEqual(success('√9', '3'))
  })

  it('only sends the inputs the operation uses', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(3))
    const user = userEvent.setup()
    render(<Calculator />)

    await user.type(field('First number'), '9')
    await user.type(field('Second number'), '100')
    await user.click(operation('Square root'))
    await user.click(submitButton())
    await settled()

    expect(sentRequests(fetchMock)[0].body).toEqual({ value: 9 })
  })
})

describe('Calculator: input validation', () => {
  it('reports every empty input and sends nothing', async () => {
    await calculateWith('Add')

    expect(fieldError('First number')).toBe('Enter a number.')
    expect(fieldError('Second number')).toBe('Enter a number.')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(shown()).toEqual(idle)
  })

  it('moves the cursor to the first input that needs fixing', async () => {
    await calculateWith('Add')
    expect(document.activeElement).toBe(field('First number'))
  })

  it('reports only the input that is wrong', async () => {
    await calculateWith('Divide', '4', '')

    expect(fieldError('Dividend')).toBeNull()
    expect(fieldError('Divisor')).toBe('Enter a number.')
    expect(document.activeElement).toBe(field('Divisor'))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['text', 'abc', 'This is not a valid number.'],
    ['a number followed by text', '12abc', 'This is not a valid number.'],
    ['two separators', '1.000,5', 'This is not a valid number.'],
    ['only a sign', '-', 'This is not a valid number.'],
    ['only spaces', '   ', 'Enter a number.'],
    ['a number too large to send', '1e400', 'This number is too large.'],
    ['a number too small to send', '1e-400', 'This number is too small.'],
  ])('rejects %s without sending a request', async (_description, text, message) => {
    await calculateWith('Add', text, '2')

    expect(fieldError('First number')).toBe(message)
    expect(fieldError('Second number')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(shown()).toEqual(idle)
  })

  it('validates the single input of square root', async () => {
    await calculateWith('Square root')

    expect(fieldError('Number')).toBe('Enter a number.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('leaves the rules of arithmetic to the backend', async () => {
    fetchMock.mockResolvedValueOnce(errorResponse(422, 'division_by_zero', 'division by zero is not allowed'))

    await calculateWith('Divide', '1', '0')
    await settled()

    expect(fieldError('Divisor')).toBeNull()
    expect(sentRequests(fetchMock)[0].body).toEqual({ a: 1, b: 0 })
  })

  it('clears the message of an input as soon as it is edited, and only that one', async () => {
    const user = await calculateWith('Add')

    await user.type(field('First number'), '6')

    expect(fieldError('First number')).toBeNull()
    expect(fieldError('Second number')).toBe('Enter a number.')
  })

  it('calculates once the inputs are fixed', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(13))
    const user = await calculateWith('Add')

    await user.type(field('First number'), '6')
    await user.type(field('Second number'), '7')
    await user.click(submitButton())
    await settled()

    expect(fieldError('Second number')).toBeNull()
    expect(shown()).toEqual(success('6 + 7', '13'))
  })

  it('removes an earlier result when the next attempt is invalid', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(5))
    const user = await calculateWith('Add', '2', '3')
    await settled()

    await user.clear(field('Second number'))
    await user.click(submitButton())

    expect(fieldError('Second number')).toBe('Enter a number.')
    expect(shown()).toEqual(idle)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('Calculator: errors returned by the backend', () => {
  it.each([
    ['Divide', ['1', '0'], 'division_by_zero', 'division by zero is not allowed', "You can't divide by zero."],
    [
      'Square root',
      ['-4'],
      'negative_square_root',
      'square root of a negative number is not a real number',
      "The square root of a negative number isn't a real number.",
    ],
    [
      'Power',
      ['-8', '0.5'],
      'undefined_result',
      'the result is not a real number',
      'This calculation has no real-number answer.',
    ],
    [
      'Add',
      ['1e308', '1e308'],
      'result_out_of_range',
      'the result is too large to be represented',
      'The result is too large or too small to display.',
    ],
    [
      'Multiply',
      ['1e-200', '1e-200'],
      'result_out_of_range',
      'the result is too small to be represented',
      'The result is too large or too small to display.',
    ],
  ])('%s %j: shows its own message for %s', async (name, texts, code, backendMessage, message) => {
    fetchMock.mockResolvedValueOnce(errorResponse(422, code, backendMessage))

    await calculateWith(name, ...texts)
    await settled()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(shown()).toEqual(failure(message))
  })

  it("shows the backend's own message for an error code it does not know", async () => {
    fetchMock.mockResolvedValueOnce(errorResponse(400, 'brand_new_code', 'a message only the backend knows'))

    await calculateWith('Add', '2', '3')
    await settled()

    expect(shown()).toEqual(failure('a message only the backend knows'))
  })

  it('keeps the numbers so the user can correct them', async () => {
    fetchMock.mockResolvedValueOnce(errorResponse(422, 'division_by_zero', 'division by zero is not allowed'))

    await calculateWith('Divide', '1', '0')
    await settled()

    expect(field('Dividend').value).toBe('1')
    expect(field('Divisor').value).toBe('0')
    expect(submitButton().disabled).toBe(false)
  })

  it('replaces the error with the result once the numbers are corrected', async () => {
    fetchMock
      .mockResolvedValueOnce(errorResponse(422, 'division_by_zero', 'division by zero is not allowed'))
      .mockResolvedValueOnce(resultResponse(0.5))
    const user = await calculateWith('Divide', '1', '0')
    await settled()

    await user.clear(field('Divisor'))
    await user.type(field('Divisor'), '2')
    await user.click(submitButton())
    await settled()

    expect(sentRequests(fetchMock).map((request) => request.body)).toEqual([
      { a: 1, b: 0 },
      { a: 1, b: 2 },
    ])
    expect(shown()).toEqual(success('1 ÷ 2', '0.5'))
  })
})

describe('Calculator: failed requests', () => {
  it('reports that the backend could not be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await calculateWith('Add', '2', '3')
    await settled()

    expect(shown()).toEqual(
      failure("Couldn't reach the calculator service. Check your connection and try again."),
    )
  })

  it.each<[string, () => Response]>([
    ['a response that is not JSON', () => new Response('this is not json', { status: 200 })],
    ['a response without a result', () => jsonResponse(200, { answer: 5 })],
    ['a server error without details', () => new Response('<html>Bad Gateway</html>', { status: 502 })],
  ])('reports %s as an unexpected response', async (_description, response) => {
    fetchMock.mockResolvedValueOnce(response())

    await calculateWith('Add', '2', '3')
    await settled()

    expect(shown()).toEqual(
      failure('The calculator service sent an unexpected response. Please try again.'),
    )
  })

  it('lets the user try again after a failed request', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(resultResponse(5))
    const user = await calculateWith('Add', '2', '3')
    await settled()

    await user.click(submitButton())
    await settled()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(shown()).toEqual(success('2 + 3', '5'))
  })
})

describe('Calculator: while a request is in flight', () => {
  it('shows progress and blocks a second submission until the answer arrives', async () => {
    const request = holdNextRequest(fetchMock)
    const user = await calculateWith('Add', '2', '3')

    expect(shown()).toEqual(loading)
    expect(submitButton().textContent).toBe('Calculating…')
    expect(submitButton().disabled).toBe(true)

    await user.click(submitButton())
    expect(fetchMock).toHaveBeenCalledTimes(1)

    request.respond(resultResponse(5))
    await settled()

    expect(shown()).toEqual(success('2 + 3', '5'))
    expect(submitButton().textContent).toBe('Calculate')
    expect(submitButton().disabled).toBe(false)
  })

  it('cancels the request and drops its answer when the operation is changed', async () => {
    holdNextRequest(fetchMock)
    const user = await calculateWith('Add', '2', '3')

    await user.click(operation('Multiply'))

    expect(sentRequests(fetchMock)[0].signal?.aborted).toBe(true)
    expect(shown()).toEqual(idle)
    expect(submitButton().disabled).toBe(false)
  })

  it('cancels the request when the calculator leaves the page', async () => {
    holdNextRequest(fetchMock)
    const user = userEvent.setup()
    const { unmount } = render(<Calculator />)
    await user.type(field('First number'), '2')
    await user.type(field('Second number'), '3')
    await user.click(submitButton())

    unmount()

    expect(sentRequests(fetchMock)[0].signal?.aborted).toBe(true)
  })
})

describe('Calculator: changing operation and sign', () => {
  it('clears the result and the messages but keeps the numbers when the operation changes', async () => {
    fetchMock.mockResolvedValueOnce(resultResponse(13))
    const user = await calculateWith('Add', '6', '7')
    await settled()

    await user.click(operation('Multiply'))

    expect(shown()).toEqual(idle)
    expect(field('First number').value).toBe('6')
    expect(field('Second number').value).toBe('7')
  })

  it('clears validation messages when the operation changes', async () => {
    const user = await calculateWith('Add')

    await user.click(operation('Divide'))

    expect(fieldError('Dividend')).toBeNull()
    expect(fieldError('Divisor')).toBeNull()
  })

  it('changes the sign of an input with its ± button', async () => {
    fetchMock.mockResolvedValueOnce(
      errorResponse(422, 'negative_square_root', 'square root of a negative number is not a real number'),
    )
    const user = userEvent.setup()
    render(<Calculator />)
    await user.click(operation('Square root'))
    await user.type(field('Number'), '4')

    await user.click(screen.getByRole('button', { name: 'Change sign of number' }))
    expect(field('Number').value).toBe('-4')

    await user.click(submitButton())
    await settled()
    expect(sentRequests(fetchMock)[0].body).toEqual({ value: -4 })

    await user.click(screen.getByRole('button', { name: 'Change sign of number' }))
    expect(field('Number').value).toBe('4')
  })
})
