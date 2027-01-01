import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ResultPanel from './ResultPanel.tsx'

const panel = () => screen.getByRole('region', { name: 'Result' })

describe('ResultPanel', () => {
  it('invites the user to calculate before there is a result', () => {
    render(<ResultPanel outcome={{ status: 'idle' }} />)

    expect(panel().textContent).toBe('Enter your numbers and press Calculate.')
    expect(panel().querySelector('output')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows progress while waiting', () => {
    render(<ResultPanel outcome={{ status: 'loading' }} />)

    expect(screen.getByRole('status').textContent).toBe('Calculating…')
    expect(panel().querySelector('output')).toBeNull()
  })

  it('shows the calculation and its result', () => {
    render(<ResultPanel outcome={{ status: 'success', expression: '2 + 3', result: 5 }} />)

    expect(panel().querySelector('.result-expression')?.textContent).toBe('2 + 3 =')
    expect(panel().querySelector('output')?.textContent).toBe('5')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each([
    [0, '0'],
    [-3, '-3'],
    [0.333333333333333, '0.333333333333333'],
    [9007199254740992, '9007199254740992'],
    [5e307, '5e+307'],
    [1e-320, '1e-320'],
  ])('shows the result %d as %s, without rounding or grouping', (result, text) => {
    render(<ResultPanel outcome={{ status: 'success', expression: 'x', result }} />)

    expect(panel().querySelector('output')?.textContent).toBe(text)
  })

  it('announces an error and shows no result', () => {
    render(<ResultPanel outcome={{ status: 'error', message: "You can't divide by zero." }} />)

    expect(screen.getByRole('alert').textContent).toBe("You can't divide by zero.")
    expect(panel().querySelector('output')).toBeNull()
  })

  it.each(['idle', 'loading', 'success', 'error'] as const)('marks the panel as %s for styling', (status) => {
    const outcome =
      status === 'success'
        ? { status, expression: '2 + 3', result: 5 }
        : status === 'error'
          ? { status, message: 'failed' }
          : { status }

    render(<ResultPanel outcome={outcome} />)

    expect(panel().dataset.status).toBe(status)
  })
})
