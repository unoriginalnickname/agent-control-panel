import type { CardRow } from '../../api/types'
import { day, splitTitle } from '../../lib/fmt'

/** The open cards nobody has touched for the longest. */
export function Untouched({ cards, max = 6 }: { cards: readonly CardRow[]; max?: number }) {
  return (
    <section className="panel glass stat">
      <h3>Untouched longest</h3>
      {cards.slice(0, max).map((c) => (
        <div key={c.n} className="old">
          <span className="mono">{day(c.updated)}</span>
          <span className="clip">
            <b>{splitTitle(c.title).key || c.id}</b> <span className="sub">{c.status.toLowerCase()}</span>
          </span>
        </div>
      ))}
    </section>
  )
}
