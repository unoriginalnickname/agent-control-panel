import { useState } from 'react'
import { post } from '../../api/client'
import { errorText } from '../../lib/errors'
import type { Notice } from '../../api/notice'
import type { Costs, LoginResult, RefreshUsageResult } from '../../api/types'
import { AccountRow } from './AccountRow'
import type { AccountLook } from './accountView'

export interface AccountRowsProps {
  looks: readonly AccountLook[]
  costs: Costs | null
  onNotice: (n: Notice) => void
  /** Read the state again (after a refresh). */
  onReload: () => unknown
}

/** The Accounts panel: one row per account, Refresh asks every account for its usage now. */
export function AccountRows({ looks, costs, onNotice, onReload }: AccountRowsProps) {
  const [refreshing, setRefreshing] = useState(false)
  // { slot id: why it gave no numbers }, until the next press
  const [failed, setFailed] = useState<Record<string, string>>({})
  // one log-in at a time: a double click opened two log-in tabs
  const [opening, setOpening] = useState<string | null>(null)

  const refresh = async () => {
    setRefreshing(true)
    setFailed({})
    try {
      const r = await post<RefreshUsageResult>('/api/refresh-usage', {})
      setFailed(r.failed)
    } catch (e) {
      onNotice({ error: true, text: `Refresh failed: ${errorText(e)}` })
    }
    try {
      await onReload()
    } finally {
      setRefreshing(false)
    }
  }

  const login = async (v: AccountLook) => {
    if (opening) return
    setOpening(v.id)
    try {
      await post<LoginResult>('/api/login', { account: v.id })
      onNotice({
        text: `Opened a log-in tab for ${v.name} in the terminal: type /login there and sign in as ${v.email ?? ''}.`,
        tab: true,
      })
    } catch (e) {
      onNotice({ error: true, text: errorText(e) })
    } finally {
      setOpening(null)
    }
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
      {looks.map((v) => (
        <AccountRow
          key={v.id}
          v={v}
          spend={costs?.accounts?.[v.id]}
          spendNote={costs?.note}
          failed={failed[v.id]}
          opening={opening}
          onLogin={() => void login(v)}
        />
      ))}
      {!looks.length && <div className="row sub">Reading the accounts…</div>}
    </section>
  )
}
