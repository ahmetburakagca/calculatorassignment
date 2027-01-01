import type { Operation } from '../api.ts'
import type { OperationDefinition } from '../operations.ts'

type OperationPickerProps = {
  operations: readonly OperationDefinition[]
  selected: Operation
  onSelect: (operation: Operation) => void
}

/** A radio group, styled as buttons, for choosing the operation. */
function OperationPicker({ operations, selected, onSelect }: OperationPickerProps) {
  return (
    <fieldset className="operations">
      <legend>Operation</legend>
      <div className="operations-grid">
        {operations.map((operation) => (
          <label key={operation.id} className="operation">
            <input
              type="radio"
              name="operation"
              value={operation.id}
              checked={operation.id === selected}
              onChange={() => onSelect(operation.id)}
            />
            <span className="operation-symbol" aria-hidden="true">
              {operation.symbol}
            </span>
            <span className="operation-label">{operation.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default OperationPicker
