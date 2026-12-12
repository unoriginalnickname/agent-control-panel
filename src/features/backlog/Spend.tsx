import type { AccountSlot } from '../../api/types'
import { money } from '../../lib/fmt'
import { useAccounts } from '../accounts/AccountsContext'
import { spendRows } from './backlogStats'

/**
 * What the agents used this week, per account and on which cards: API-equivalent dollars from the token counts in
 * the transcripts (a subscription does not bill them; it shows where the usage went).
 */
export function Spend({ slots }: { slots: readonly AccountSlot[] }) {
  const { costs } = useAccounts()
  if (!costs?.accounts) {
    return (
      <section className="panel glass stat">
        <h3>Spend, 7 days</h3>
        <div className="sub">{costs?.error ? `Not read: ${costs.error}` : 'Reading the transcripts…'}</div>
      </section>
    )
  }
  const { accounts, cards } = spendRows(costs, slots)
  const top = Math.max(1, ...accounts.map((a) => a.usd_week ?? 0))
  return (
    <section className="panel glass stat" title={costs.note}>
      <h3>Spend, 7 days</h3>
      {accounts.map((a) => (
        <div key={a.id} className="cnt" title={`today ${money(a.usd_today)}, all time ${money(a.usd_all)}`}>
          <span className="clip" style={{ color: a.hex }}>
            {a.name}
          </span>
          <span className="track">
            <span style={{ width: `${((a.usd_week ?? 0) / top) * 100}%`, background: a.hex }} />
          </span>
          <span className="mono">{money(a.usd_week)}</span>
        </div>
      ))}
      {cards.map((c) => (
        <div key={c.card} className="old">
          <span className="mono">{money(c.usd_week)}</span>
          <span className="clip">
            <b>TASK-{c.card}</b> <span className="sub">{c.sessions} sessions</span>
          </span>
        </div>
      ))}
    </section>
  )
}
