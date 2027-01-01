// The seven operations the interface offers: how each is labelled, which
// inputs it needs, and how it is sent to the backend. Nothing is calculated here.

import type { BinaryOperation, Calculation, Operation, UnaryOperation } from './api.ts'

export type OperationDefinition = {
  id: Operation
  label: string
  symbol: string
  /** One label per input the operation needs. */
  fields: readonly string[]
  /** Builds the request for the backend from the entered numbers. */
  toCalculation: (operands: number[]) => Calculation
  /** Describes the calculation for display, for example "2 + 3". */
  expression: (operands: number[]) => string
}

/** Formats an operand, wrapping negatives so "2 − (-3)" stays readable. */
function operand(value: number): string {
  return value < 0 ? `(${value})` : String(value)
}

function binary(
  id: BinaryOperation,
  label: string,
  symbol: string,
  fields: readonly [string, string],
  expression: (a: number, b: number) => string,
): OperationDefinition {
  return {
    id,
    label,
    symbol,
    fields,
    toCalculation: ([a, b]) => ({ operation: id, a, b }),
    expression: ([a, b]) => expression(a, b),
  }
}

function unary(
  id: UnaryOperation,
  label: string,
  symbol: string,
  field: string,
  expression: (value: number) => string,
): OperationDefinition {
  return {
    id,
    label,
    symbol,
    fields: [field],
    toCalculation: ([value]) => ({ operation: id, value }),
    expression: ([value]) => expression(value),
  }
}

const TWO_NUMBERS = ['First number', 'Second number'] as const

export const OPERATIONS: readonly OperationDefinition[] = [
  binary('add', 'Add', '+', TWO_NUMBERS, (a, b) => `${operand(a)} + ${operand(b)}`),
  binary('subtract', 'Subtract', '−', TWO_NUMBERS, (a, b) => `${operand(a)} − ${operand(b)}`),
  binary('multiply', 'Multiply', '×', TWO_NUMBERS, (a, b) => `${operand(a)} × ${operand(b)}`),
  binary('divide', 'Divide', '÷', ['Dividend', 'Divisor'], (a, b) => `${operand(a)} ÷ ${operand(b)}`),
  binary('power', 'Power', 'xʸ', ['Base', 'Exponent'], (a, b) => `${operand(a)} ^ ${operand(b)}`),
  unary('sqrt', 'Square root', '√', 'Number', (value) => `√${operand(value)}`),
  binary('percentage', 'Percentage', '%', ['Number', 'Percent'], (a, b) => `${b}% of ${operand(a)}`),
]
