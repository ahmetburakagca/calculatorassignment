import type { Ref } from 'react'

type NumberFieldProps = {
  id: string
  label: string
  value: string
  error?: string
  onChange: (value: string) => void
  inputRef?: Ref<HTMLInputElement>
}

/** Adds or removes a leading minus sign. */
function toggleSign(value: string): string {
  const trimmed = value.trimStart()
  return /^[-\u2212]/.test(trimmed) ? trimmed.slice(1) : `-${trimmed}`
}

/** A labelled text input for one number, with its validation message. */
function NumberField({ id, label, value, error, onChange, inputRef }: NumberFieldProps) {
  const errorId = `${id}-error`

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-control">
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="go"
          placeholder="0"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        {/* Phone number pads often have no minus key. */}
        <button
          type="button"
          className="sign-toggle"
          onClick={() => onChange(toggleSign(value))}
          aria-label={`Change sign of ${label.toLowerCase()}`}
          title="Change sign"
        >
          ±
        </button>
      </div>
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  )
}

export default NumberField
