import type { DriverDecision, DriverRequest } from '../../api/types'

/** One question a driver asks, with what the owner can answer right here. */
export function DecisionView({
  q,
  card,
  busy,
  words,
  onWords,
  act,
}: {
  q: DriverDecision
  card: string
  busy: boolean
  /** The owner's reason typed so far (a full live run needs one). */
  words: string
  onWords: (v: string) => void
  act: (req: DriverRequest) => void
}) {
  const job = q.job
  return (
    <div className="decision">
      <div>{q.text}</div>
      {q.kind === 'full_live' && job && (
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
              act({ card, op: 'yes', job, why: words })
            }}
          >
            Yes, run it
          </button>
        </div>
      )}
      {q.kind === 'parked' && job && (
        <div className="form-row tight">
          <button
            type="button"
            className="btn small ghost"
            disabled={busy}
            onClick={() => {
              act({ card, op: 'drop', job })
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
