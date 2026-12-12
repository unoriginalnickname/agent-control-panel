import { useState } from 'react'
import { post } from '../../api/client'
import { errorText } from '../../lib/errors'
import type { Notice } from '../../api/notice'
import type { HubState, LaunchOptions, LaunchResult } from '../../api/types'
import { Status } from '../../components/Status'
import { DEFAULT_FOLDER } from '../../config'
import { useFocusOnMount } from '../../hooks/useFocusOnMount'
import { useKey } from '../../hooks/useKey'
import { pct } from '../../lib/fmt'
import { Planet } from '../3d/Planet'
import { AccountOptions } from '../accounts/AccountOptions'
import type { AccountLook } from '../accounts/accountView'
import { FolderField } from './FolderField'

export interface NewAgentProps {
  state: HubState | null
  opts: LaunchOptions | null
  looks: readonly AccountLook[]
  onStarted: (n: Notice) => void
  onClose: () => void
}

/**
 * New agent: a small glass card that opens from the agent list's + button, over the list. The defaults are filled in
 * (recommended account, last folder, lean profile), so Start is one press. Esc or a click outside closes it; starting
 * closes it too.
 */
export function NewAgentDialog({ state, opts, looks, onStarted, onClose }: NewAgentProps) {
  const recId = state?.recommended?.id
  const rec = looks.find((v) => v.id === recId)
  const [form, setForm] = useState<{ folder?: string; profile?: string; account?: string }>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const submit = useFocusOnMount<HTMLButtonElement>()
  useKey('Escape', onClose)

  const folder = form.folder ?? opts?.folder ?? DEFAULT_FOLDER
  const profile = form.profile ?? opts?.profile ?? ''
  const account = form.account ?? opts?.account ?? recId ?? ''
  const chosen = looks.find((x) => x.id === account)

  const start = async () => {
    setBusy(true)
    setErr(null)
    try {
      const r = await post<LaunchResult>('/api/launch', { folder, profile, account })
      const on = looks.find((v) => v.id === r.account)?.name ?? r.account
      onStarted({ text: `Started ${r.name} on ${on}.`, tab: r.tab })
      onClose()
    } catch (e) {
      setErr(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="na-veil" onClick={onClose} aria-hidden="true" />
      <section className="na" role="dialog" aria-labelledby="na-h" style={chosen ? { '--acc': chosen.hex } : undefined}>
        <div className="na-head">
          {chosen ? (
            <Planet id={chosen.id} hex={chosen.hex} size={40} label={chosen.name} />
          ) : (
            <span className="noacc" style={{ width: 40, height: 40 }} />
          )}
          <div className="na-title">
            <h2 id="na-h">New agent</h2>
            <div className="sub">
              {rec ? (
                <>
                  Recommended <b style={{ color: rec.hex }}>{rec.name}</b>
                  {rec.five != null && rec.week != null ? ` · ${pct(Math.min(rec.five, rec.week))} usable` : ''}
                </>
              ) : (
                <span className="alarm">No account can start now: see Accounts below.</span>
              )}
            </div>
          </div>
          <button type="button" className="at-x na-x" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void start()
          }}
        >
          <FolderField
            value={folder}
            onChange={(x) => {
              setForm((f) => ({ ...f, folder: x }))
            }}
          />
          <div className="na-two">
            <label className="field">
              Profile
              <select
                value={profile}
                onChange={(e) => {
                  const v = e.target.value
                  setForm((f) => ({ ...f, profile: v }))
                }}
              >
                {(opts?.profiles ?? []).map((p) => (
                  <option key={p.id} value={p.id} title={p.about}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Account
              <select
                value={account}
                onChange={(e) => {
                  const v = e.target.value
                  setForm((f) => ({ ...f, account: v }))
                }}
              >
                {/* with no default the browser would show the first account as if it were picked */}
                {!account && (
                  <option value="" disabled>
                    Pick an account
                  </option>
                )}
                <AccountOptions accounts={opts?.accounts ?? []} looks={looks} />
              </select>
            </label>
          </div>
          <button ref={submit} type="submit" className="btn primary" disabled={busy || !account}>
            {busy ? 'Starting…' : 'Start agent'}
          </button>
        </form>
        {(err ?? opts?.error) && <Status tone="alarm">{err ?? opts?.error}</Status>}
      </section>
    </>
  )
}
