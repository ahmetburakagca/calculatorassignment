import { describe, expect, it } from 'vitest'
import { parseNumber } from './numberInput.ts'

describe('parseNumber', () => {
  it.each([
    ['an integer', '42', 42],
    ['a negative number', '-7', -7],
    ['an explicit plus sign', '+7', 7],
    ['a decimal with a full stop', '3.5', 3.5],
    ['a decimal with a comma', '3,5', 3.5],
    ['a leading full stop', '.5', 0.5],
    ['a leading comma', ',5', 0.5],
    ['a trailing full stop', '5.', 5],
    ['surrounding spaces', '  12  ', 12],
    ['exponent notation', '1e3', 1000],
    ['a negative exponent', '2.5E-1', 0.25],
    ['zero', '0', 0],
    ['zero with decimals', '0.000', 0],
    ['zero with an exponent', '0e5', 0],
    ['zero with a huge negative exponent', '0e-400', 0],
    ['the smallest kind of number that can be represented', '1e-320', 1e-320],
    ['the largest number', '1.7976931348623157e308', Number.MAX_VALUE],
    ['the typographic minus sign', '\u22124', -4],
    ['Arabic-Indic digits', '\u0663\u0665', 35],
    ['Arabic-Indic digits with the Arabic separator', '\u0663\u066B\u0665', 3.5],
    ['Persian digits', '\u06F1\u06F2', 12],
    ['Devanagari digits', '\u0969\u096B', 35],
    ['Thai digits', '\u0E51\u0E52', 12],
    ['full-width digits', '\uFF11\uFF12', 12],
    ['full-width digits with a full-width full stop', '\uFF13\uFF0E\uFF15', 3.5],
    // Thousands separators are not supported: the comma is always a decimal separator.
    ['a comma followed by three digits', '1,000', 1],
  ])('accepts %s', (_description, text, expected) => {
    expect(parseNumber(text)).toEqual({ ok: true, value: expected })
  })

  it.each([
    ['nothing', ''],
    ['only spaces', '   '],
  ])('asks for a number when given %s', (_description, text) => {
    expect(parseNumber(text)).toEqual({ ok: false, error: 'Enter a number.' })
  })

  it.each([
    ['letters', 'abc'],
    ['a number followed by letters', '12abc'],
    ['two different separators', '1.000,5'],
    ['two full stops', '1.2.3'],
    ['only a sign', '-'],
    ['only a separator', '.'],
    ['a space inside the number', '1 000'],
    ['a doubled sign', '--5'],
    ['the word Infinity', 'Infinity'],
    ['the word NaN', 'NaN'],
    ['hexadecimal', '0x10'],
    ['an expression', '1+2'],
    ['an exponent without digits', '1e'],
  ])('rejects %s as not a number', (_description, text) => {
    expect(parseNumber(text)).toEqual({ ok: false, error: 'This is not a valid number.' })
  })

  it.each([
    ['a number beyond the largest one', '1e400'],
    ['a negative number beyond the largest one', '-1e400'],
  ])('rejects %s as too large', (_description, text) => {
    expect(parseNumber(text)).toEqual({ ok: false, error: 'This number is too large.' })
  })

  // A number written as non-zero must never be read as zero.
  it.each([
    ['a number closer to zero than the smallest one', '1e-400'],
    ['a negative number closer to zero than the smallest one', '-1e-400'],
    ['such a number written out in full', `0.${'0'.repeat(400)}1`],
    ['such a number written with a comma', `,${'0'.repeat(400)}5`],
    ['such a number in Arabic-Indic digits', '\u0661e-\u0664\u0660\u0660'],
  ])('rejects %s as too small', (_description, text) => {
    expect(parseNumber(text)).toEqual({ ok: false, error: 'This number is too small.' })
  })
})
