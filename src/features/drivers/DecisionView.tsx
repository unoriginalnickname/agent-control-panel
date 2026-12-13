import type { DriverDecision, DriverRequest } from '../../api/types'

/** One question a driver asks, with what the owner can answer right here. */
export function DecisionView({
  decision,
  card,
  busy,
  words,
  onWords,
  onAct,
}: {
  decision: DriverDecision
  card: string
  busy: boolean
  /** The owner's reason typed so far (a full live run needs one). */
  words: string
  onWords: (text: string) => void
  onAct: (req: DriverRequest) => void
}) {
  const job = decision.job
  return (
    <div className="decision">
      <div>{decision.text}</div>
      {decision.kind === 'full_live' && job && (
        <div className="form-row tight">
          <input
            placeholder="Your words: why it may run the full live suite"
            aria-label="Why it may run the full live suite"
            value={words}
            onChange={(e) => {
              onWords(e.target.value)
            }}
          />
          <button
            type="button"
            className="btn small primary"
            disabled={busy || !words.trim()}
            onClick={() => {
              onAct({ card, op: 'yes', job, why: words })
            }}
          >
            Yes, run it
          </button>
        </div>
      )}
      {decision.kind === 'parked' && job && (
        <div className="form-row tight">
          <button
            type="button"
            className="btn small ghost"
            disabled={busy}
            onClick={() => {
              onAct({ card, op: 'drop', job })
            }}
          >
            Drop this job
          </button>
          <span className="sub">Land or rewrite: start an agent on the card and tell it which.</span>
        </div>
      )}
    </div>
  )
}
