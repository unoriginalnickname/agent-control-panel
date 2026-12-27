import { useState } from 'react'
import type { TermTab } from '../plugins/messages'
import type { Notice } from '../../lib/notice'
import type { LoginResult, RefreshUsageResult } from '../../api/types'
import { ChangeStatus } from '../../components/ChangeStatus'
import { useChange } from '../../hooks/useChange'
import { AccountRow } from './AccountRow'
import { useAccounts } from './AccountsContext'
import { signalOf, usableOf } from './accountSignal'
import type { AccountLook } from './accountView'

const rank = { ready: 0, low: 1, unknown: 2, login: 3, stopped: 3, wait: 4 }
const room = (a: AccountLook) => usableOf(a.five, a.week) ?? -1

export interface AccountRowsProps {
  tabs?: readonly TermTab[] | undefined
  onNotice: (n: Notice) => void
}

/** The Accounts panel: one row per account, Refresh asks every account for its usage now. */
export function AccountRows({ onNotice, tabs }: AccountRowsProps) {
  const { looks, costs, reload, everyday, warnUnder } = useAccounts()
  const running = new Map<string, number>()
  for (const tab of tabs ?? []) {
    if (!tab.alive || (tab.state && !['running', 'waiting', 'limit'].includes(tab.state))) continue
    const id = tab.account || everyday.id
    running.set(id, (running.get(id) ?? 0) + 1)
  }
  const usage = useChange('usage')
  const loginTab = useChange('log in')
  const [reading, setReading] = useState(false)
  const refreshing = usage.busy || reading
  // { slot id: why it gave no numbers }, until the next press
  const [failed, setFailed] = useState<Record<string, string>>({})
  // one log-in at a time: a double click opened two log-in tabs
  const [opening, setOpening] = useState<string | null>(null)

  const refresh = async () => {
    setFailed({})
    const r = await usage.run<RefreshUsageResult>('/api/refresh-usage', {})
    if (!r) return
    if (r.ok) setFailed(r.answer.failed)
    else onNotice({ error: true, text: `Refresh failed: ${r.problem}` })
    setReading(true)
    try {
      await reload()
    } finally {
      setReading(false)
    }
  }

  const login = async (account: AccountLook) => {
    if (loginTab.busy) return
    setOpening(account.id)
    const r = await loginTab.run<LoginResult>('/api/login', { account: account.id })
    if (r?.ok) {
      onNotice({
        text: `Opened a log-in tab for ${account.name} in the terminal: type /login there and sign in.`,
        tab: true,
      })
    } else if (r) onNotice({ error: true, text: r.problem })
    setOpening(null)
  }

  return (
    <section className="panel" aria-labelledby="acc-h">
      <div className="panel-head">
        <h2 id="acc-h">Accounts</h2>
        <button
          type="button"
          className="btn small ghost acc-refresh"
          disabled={refreshing}
          onClick={() => void refresh()}
        >
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {/* a problem is told by the message over the terminal */}
      <ChangeStatus change={{ ...usage, problem: null }} />
      <ChangeStatus change={{ ...loginTab, problem: null }} waiting="The log-in tab is still coming." />
      {looks
        .toSorted(
          (a, b) =>
            Number(b.rec) - Number(a.rec) ||
            rank[signalOf(a, warnUnder).kind] - rank[signalOf(b, warnUnder).kind] ||
            room(b) - room(a),
        )
        .map((look) => (
          <AccountRow
            key={look.id}
            account={look}
            running={tabs ? (running.get(look.id) ?? 0) : undefined}
            spend={costs?.accounts?.[look.id]}
            spendNote={costs?.note}
            failed={failed[look.id]}
            opening={opening}
            onLogin={() => void login(look)}
          />
        ))}
      {!looks.length && <div className="row sub">Reading the accounts…</div>}
    </section>
  )
}
