import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Operation } from '../api.ts'
import { OPERATIONS } from '../operations.ts'
import OperationPicker from './OperationPicker.tsx'

function renderPicker(selected: Operation) {
  const onSelect = vi.fn<(operation: Operation) => void>()
  render(<OperationPicker operations={OPERATIONS} selected={selected} onSelect={onSelect} />)
  return onSelect
}

describe('OperationPicker', () => {
  it('lists every operation by name inside a labelled group', () => {
    renderPicker('add')

    expect(screen.getByRole('group', { name: 'Operation' })).toBeTruthy()
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual(
      OPERATIONS.map((operation) => operation.id),
    )
    for (const operation of OPERATIONS) {
      expect(screen.getByRole('radio', { name: operation.label })).toBeTruthy()
    }
  })

  it('marks only the selected operation', () => {
    renderPicker('divide')

    const checked = screen.getAllByRole<HTMLInputElement>('radio').filter((radio) => radio.checked)
    expect(checked.map((radio) => radio.value)).toEqual(['divide'])
  })

  it('reports the operation the user picks', async () => {
    const onSelect = renderPicker('add')

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Square root' }))

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('sqrt')
  })
})
