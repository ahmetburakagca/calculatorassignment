export type Outcome =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; expression: string; result: number }
  | { status: 'error'; message: string }

type ResultPanelProps = {
  outcome: Outcome
}

/** Shows the result of the last calculation, or why there is none. */
function ResultPanel({ outcome }: ResultPanelProps) {
  return (
    <section className="result" data-status={outcome.status} aria-label="Result">
      {outcome.status === 'idle' && (
        <p className="result-hint">Enter your numbers and press Calculate.</p>
      )}

      {outcome.status === 'loading' && (
        <p className="result-hint" role="status">
          Calculating…
        </p>
      )}

      {outcome.status === 'success' && (
        <p className="result-success" role="status">
          <span className="result-expression">{outcome.expression} =</span>
          <output className="result-value">{String(outcome.result)}</output>
        </p>
      )}

      {outcome.status === 'error' && (
        <p className="result-error" role="alert">
          {outcome.message}
        </p>
      )}
    </section>
  )
}

export default ResultPanel
