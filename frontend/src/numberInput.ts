// Turns what a user typed into a number, or explains why it is not one.
// This only checks the format; whether a calculation is possible is the
// backend's decision.

export type ParsedNumber =
  | { ok: true; value: number }
  | { ok: false; error: string }

// Decimal separators: full stop, comma, and the Arabic decimal separator.
const DECIMAL_SEPARATORS = /[.,\u066B]/g

// Sign, digits with an optional fraction, optional exponent.
const NUMBER_FORMAT = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i

export function parseNumber(text: string): ParsedNumber {
  const trimmed = text.trim()
  if (trimmed === '') {
    return { ok: false, error: 'Enter a number.' }
  }

  const normalized = toAsciiDigits(trimmed.normalize('NFKC'))
    .replace(/\u2212/g, '-') // the typographic minus sign
    .replace(DECIMAL_SEPARATORS, '.')

  if (!NUMBER_FORMAT.test(normalized)) {
    return { ok: false, error: 'This is not a valid number.' }
  }

  const value = Number(normalized)
  if (!Number.isFinite(value)) {
    return { ok: false, error: 'This number is too large.' }
  }
  // Written as something other than zero, yet read as zero: the number is
  // closer to zero than anything that can be represented.
  if (value === 0 && /[1-9]/.test(normalized.split(/e/i)[0])) {
    return { ok: false, error: 'This number is too small.' }
  }

  return { ok: true, value }
}

/**
 * Replaces the decimal digits of any script (Arabic-Indic ٣, Devanagari ३,
 * full-width ３, …) with ASCII digits. Unicode encodes every set of decimal
 * digits as a run of ten consecutive characters from zero to nine, so a
 * digit's value is its distance from the start of its run.
 */
function toAsciiDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (digit) => {
    const codePoint = digit.codePointAt(0)!
    let runStart = codePoint
    while (/\p{Nd}/u.test(String.fromCodePoint(runStart - 1))) {
      runStart--
    }
    return String((codePoint - runStart) % 10)
  })
}
