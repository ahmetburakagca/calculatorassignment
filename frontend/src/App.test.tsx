import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

describe('App', () => {
  it('shows the title and the calculator', () => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Calculator' })).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(7)
    expect(screen.getByRole('button', { name: 'Calculate' })).toBeTruthy()
  })
})
