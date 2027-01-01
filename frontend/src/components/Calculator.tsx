import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { calculate } from '../api.ts'
import type { Operation } from '../api.ts'
import { describeError } from '../errorMessages.ts'
import { parseNumber } from '../numberInput.ts'
import { OPERATIONS } from '../operations.ts'
import NumberField from './NumberField.tsx'
import OperationPicker from './OperationPicker.tsx'
import ResultPanel from './ResultPanel.tsx'
import type { Outcome } from './ResultPanel.tsx'
import './Calculator.css'

// The form has two inputs; an operation uses the first one or both.
const FIELD_NAMES = ['a', 'b'] as const
type FieldName = (typeof FIELD_NAMES)[number]

const IDLE: Outcome = { status: 'idle' }

/** The calculator form: choose an operation, enter numbers, see the result. */
function Calculator() {
  const [operationId, setOperationId] = useState<Operation>(OPERATIONS[0].id)
  const [values, setValues] = useState<Record<FieldName, string>>({ a: '', b: '' })
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({})
  const [outcome, setOutcome] = useState<Outcome>(IDLE)

  const inputs = useRef<Partial<Record<FieldName, HTMLInputElement | null>>>({})
  const pendingRequest = useRef<AbortController | null>(null)

  // Drop the answer to a request nobody is waiting for any more.
  useEffect(() => () => pendingRequest.current?.abort(), [])

  const operation = OPERATIONS.find((candidate) => candidate.id === operationId)!
  const activeFields = FIELD_NAMES.slice(0, operation.fields.length)
  const isLoading = outcome.status === 'loading'

  function selectOperation(next: Operation) {
    pendingRequest.current?.abort()
    setOperationId(next)
    setFieldErrors({})
    setOutcome(IDLE)
  }

  function changeValue(name: FieldName, value: string) {
    setValues((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const errors: Partial<Record<FieldName, string>> = {}
    const operands: number[] = []
    for (const name of activeFields) {
      const parsed = parseNumber(values[name])
      if (parsed.ok) {
        operands.push(parsed.value)
      } else {
        errors[name] = parsed.error
      }
    }

    setFieldErrors(errors)
    const firstInvalid = activeFields.find((name) => errors[name])
    if (firstInvalid) {
      setOutcome(IDLE)
      inputs.current[firstInvalid]?.focus()
      return
    }

    pendingRequest.current?.abort()
    const request = new AbortController()
    pendingRequest.current = request
    setOutcome({ status: 'loading' })

    try {
      const result = await calculate(operation.toCalculation(operands), request.signal)
      setOutcome({ status: 'success', expression: operation.expression(operands), result })
    } catch (error) {
      if (request.signal.aborted) {
        return
      }
      setOutcome({ status: 'error', message: describeError(error) })
    }
  }

  return (
    <form className="calculator" onSubmit={handleSubmit} noValidate>
      <OperationPicker operations={OPERATIONS} selected={operationId} onSelect={selectOperation} />

      <div className="fields" data-count={activeFields.length}>
        {activeFields.map((name, index) => (
          <NumberField
            key={name}
            id={`operand-${name}`}
            label={operation.fields[index]}
            value={values[name]}
            error={fieldErrors[name]}
            onChange={(value) => changeValue(name, value)}
            inputRef={(element) => {
              inputs.current[name] = element
            }}
          />
        ))}
      </div>

      <button type="submit" className="submit" disabled={isLoading}>
        {isLoading ? 'Calculating…' : 'Calculate'}
      </button>

      <ResultPanel outcome={outcome} />
    </form>
  )
}

export default Calculator
