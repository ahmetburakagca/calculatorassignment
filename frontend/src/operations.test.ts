import { describe, expect, it } from 'vitest'
import { OPERATIONS } from './operations.ts'

const byId = (id: string) => OPERATIONS.find((operation) => operation.id === id)!

describe('OPERATIONS', () => {
  it('offers the seven operations, in display order', () => {
    expect(OPERATIONS.map((operation) => operation.id)).toEqual([
      'add',
      'subtract',
      'multiply',
      'divide',
      'power',
      'sqrt',
      'percentage',
    ])
  })

  it('gives every operation a label and a symbol', () => {
    for (const operation of OPERATIONS) {
      expect(operation.label).not.toBe('')
      expect(operation.symbol).not.toBe('')
    }
  })

  it.each([
    ['add', ['First number', 'Second number']],
    ['subtract', ['First number', 'Second number']],
    ['multiply', ['First number', 'Second number']],
    ['divide', ['Dividend', 'Divisor']],
    ['power', ['Base', 'Exponent']],
    ['percentage', ['Number', 'Percent']],
    ['sqrt', ['Number']],
  ])('%s asks for the inputs %j', (id, fields) => {
    expect(byId(id).fields).toEqual(fields)
  })

  it.each([
    ['add', [2, 3], { operation: 'add', a: 2, b: 3 }],
    ['subtract', [2, 3], { operation: 'subtract', a: 2, b: 3 }],
    ['multiply', [2, 3], { operation: 'multiply', a: 2, b: 3 }],
    ['divide', [6, 3], { operation: 'divide', a: 6, b: 3 }],
    ['power', [2, 10], { operation: 'power', a: 2, b: 10 }],
    ['percentage', [200, 15], { operation: 'percentage', a: 200, b: 15 }],
    ['sqrt', [9], { operation: 'sqrt', value: 9 }],
  ])('%s builds the request for the backend', (id, operands, calculation) => {
    expect(byId(id).toCalculation(operands)).toEqual(calculation)
  })

  it.each([
    ['add', [2, 3], '2 + 3'],
    ['subtract', [5, 8], '5 − 8'],
    ['multiply', [4, 2.5], '4 × 2.5'],
    ['divide', [7, 2], '7 ÷ 2'],
    ['power', [2, 10], '2 ^ 10'],
    ['percentage', [200, 15], '15% of 200'],
    ['sqrt', [9], '√9'],
  ])('%s describes the calculation', (id, operands, expression) => {
    expect(byId(id).expression(operands)).toBe(expression)
  })

  it.each([
    ['add', [-2, -3], '(-2) + (-3)'],
    ['subtract', [2, -3], '2 − (-3)'],
    ['power', [-2, 3], '(-2) ^ 3'],
    ['percentage', [-200, -15], '-15% of (-200)'],
    ['sqrt', [-4], '√(-4)'],
  ])('%s puts negative numbers in brackets', (id, operands, expression) => {
    expect(byId(id).expression(operands)).toBe(expression)
  })
})
