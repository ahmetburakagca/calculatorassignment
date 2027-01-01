import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import NumberField from './NumberField.tsx'

function renderField(value: string, error?: string) {
  const onChange = vi.fn<(value: string) => void>()
  render(<NumberField id="amount" label="Amount" value={value} error={error} onChange={onChange} />)
  return onChange
}

describe('NumberField', () => {
  it('shows its label and value', () => {
    renderField('12')

    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Amount' }).value).toBe('12')
  })

  it('asks phones for the decimal keypad', () => {
    renderField('')

    expect(screen.getByRole('textbox').getAttribute('inputmode')).toBe('decimal')
  })

  it('reports what the user types', async () => {
    const onChange = renderField('')

    await userEvent.setup().type(screen.getByRole('textbox'), '7')

    expect(onChange).toHaveBeenCalledExactlyOnceWith('7')
  })

  it('shows no message and is not marked invalid without an error', () => {
    renderField('12')

    const input = screen.getByRole('textbox')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(input.getAttribute('aria-describedby')).toBeNull()
  })

  it('shows the error and links it to the input', () => {
    renderField('abc', 'This is not a valid number.')

    const input = screen.getByRole('textbox')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const message = document.getElementById(input.getAttribute('aria-describedby')!)
    expect(message?.textContent).toBe('This is not a valid number.')
  })

  it.each([
    ['adds a minus sign', '4', '-4'],
    ['removes a minus sign', '-4', '4'],
    ['removes a typographic minus sign', '\u22124', '4'],
    ['ignores leading spaces', '  -4', '4'],
    ['puts a minus sign in an empty input', '', '-'],
    ['keeps decimals', '3,5', '-3,5'],
  ])('the ± button %s', async (_description, before, after) => {
    const onChange = renderField(before)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Change sign of amount' }))

    expect(onChange).toHaveBeenCalledExactlyOnceWith(after)
  })

  it('does not submit the form when the ± button is pressed', () => {
    renderField('4')

    expect(screen.getByRole('button', { name: 'Change sign of amount' }).getAttribute('type')).toBe('button')
  })
})
