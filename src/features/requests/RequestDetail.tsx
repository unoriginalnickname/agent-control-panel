import { useState } from 'react'
import type { AgentRequest, RequestChange } from '../../api/types'
import { resetText } from '../../lib/fmt'

interface Props {
  request: AgentRequest
  /** Every request, for "the same as". */
  all: readonly AgentRequest[]
  now: number
  busy: boolean
  onChange: (c: RequestChange) => void
}

/** One request opened: who asked for it, in their own words, and what can be answered. */
export function RequestDetail({ request: r, all, now, busy, onChange }: Props) {
  const [card, setCard] = useState('')
  const [why, setWhy] = useState('')
  return (
    <div className="request-detail">
      <ul>
        {r.asks.map((a, i) => (
          <li key={i}>
            <span className="sub">
              {[a.card, a.agent ?? 'card note', resetText(a.at, now)].filter(Boolean).join(' · ')}
            </span>
            {a.text !== r.text && <div>{a.text}</div>}
          </li>
        ))}
      </ul>
      {r.why && <div className="sub">Declined because: {r.why}</div>}
      <div className="request-answers">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onChange({ id: r.id, state: 'card', card: card.trim() })
          }}
        >
          <input
            aria-label="Card that was made for it"
            placeholder="Card id"
            value={card}
            onChange={(e) => {
              setCard(e.target.value)
            }}
          />
          <button type="submit" disabled={busy || !card.trim()}>
            Card made
          </button>
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onChange({ id: r.id, state: 'declined', why: why.trim() })
          }}
        >
          <input
            aria-label="Why it is declined"
            placeholder="Why (may be empty)"
            maxLength={300}
            value={why}
            onChange={(e) => {
              setWhy(e.target.value)
            }}
          />
          <button type="submit" disabled={busy}>
            Decline
          </button>
        </form>
        {r.state !== 'new' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              onChange({ id: r.id, state: 'new' })
            }}
          >
            Open again
          </button>
        )}
        <select
          value=""
          disabled={busy}
          aria-label="The same as another request"
          onChange={(e) => {
            if (e.target.value) onChange({ id: r.id, same: e.target.value })
          }}
        >
          <option value="">The same as…</option>
          {all
            .filter((x) => x.id !== r.id)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.text}
              </option>
            ))}
        </select>
      </div>
      {r.joined.map((j) => (
        <div key={j.id} className="request-joined">
          <span className="sub">Joined: {j.text}</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              onChange({ id: j.id, same: null })
            }}
          >
            Not the same
          </button>
        </div>
      ))}
    </div>
  )
}
