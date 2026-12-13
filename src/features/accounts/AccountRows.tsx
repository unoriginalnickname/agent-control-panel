import { useState } from 'react'
import { post } from '../../api/client'
import { errorText } from '../../lib/errors'
import type { Notice } from '../../api/notice'
import type { LoginResult, RefreshUsageResult } from '../../api/types'
import { AccountRow } from './AccountRow'
import { useAccounts } from './AccountsContext'
import type { AccountLook } from './accountView'

export interface AccountRowsProps {
  onNotice: (n: Notice) => void
}

/** The Accounts panel: one row per account, Refresh asks every account for its usage now. */
export function AccountRows({ onNotice }: AccountRowsProps) {
  const { looks, costs, reload } = useAccounts()
  const [refreshing, setRefreshing] = useState(false)
  // { slot id: why it gave no numbers }, until the next press
  const [failed, setFailed] = useState<Record<string, string>>({})
  // one log-in at a time: a double click opened two log-in tabs
  const [opening, setOpening] = useState<string | null>(null)

  const refresh = async () => {
    setRefreshing(true)
    setFailed({})
    try {
      const result = await post<RefreshUsageResult>('/api/refresh-usage', {})
      setFailed(result.failed)
    } catch (e) {
      onNotice({ error: true, text: `Refresh failed: ${errorText(e)}` })
    }
    try {
      await reload()
    } finally {
      setRefreshing(false)
    }
  }

  const login = async (account: AccountLook) => {
    if (opening) return
    setOpening(account.id)
    try {
      await post<LoginResult>('/api/login', { account: account.id })
      onNotice({
        text: `Opened a log-in tab for ${account.name} in the terminal: type /login there and sign in as ${account.email ?? ''}.`,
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
      {looks.map((look) => (
        <AccountRow
          key={look.id}
          account={look}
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
