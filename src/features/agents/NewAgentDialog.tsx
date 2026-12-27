import { useProgram } from '../sheet/useProgram'
import { useState } from 'react'
import type { Notice } from '../../lib/notice'
import type { LaunchOptions, LaunchResult } from '../../api/types'
import { ChangeStatus } from '../../components/ChangeStatus'
import { Status } from '../../components/Status'
import { DEFAULT_FOLDER } from '../../config'
import { useChange } from '../../hooks/useChange'
import { useFocusOnMount } from '../../hooks/useFocusOnMount'
import { useKey } from '../../hooks/useKey'
import { pct } from '../../lib/fmt'
import { AccountIcon } from '../accounts/AccountIcon'
import { AccountOptions } from '../accounts/AccountOptions'
import { usableOf } from '../accounts/accountSignal'
import { useAccounts } from '../accounts/AccountsContext'
import { STILL_COMING } from '../sheet/sheetText'
import { FolderField } from './FolderField'

export interface NewAgentDialogProps {
  launchOptions: LaunchOptions | null
  onStarted: (n: Notice) => void
  onClose: () => void
}

/**
 * New session: a small glass card that opens from the agent list's + button, over the list. The defaults are filled in
 * (recommended account, last folder, full profile), so Start is one press. Esc or a click outside closes it; starting
 * closes it too. While a session is on its way to a folder, no second one is started there.
 */
export function NewAgentDialog({ launchOptions, onStarted, onClose }: NewAgentDialogProps) {
  const run = useProgram(launchOptions?.programs)
  const { looks, recommendedId } = useAccounts()
  const recommended = looks.find((look) => look.id === recommendedId)
  const usable = recommended ? usableOf(recommended.five, recommended.week) : null
  const [form, setForm] = useState<{ folder?: string; profile?: string; account?: string }>({})
  const submit = useFocusOnMount<HTMLButtonElement>()
  useKey('Escape', onClose)

  const folder = form.folder ?? launchOptions?.folder ?? DEFAULT_FOLDER
  const profile =
    form.profile ?? (launchOptions?.profiles.some((p) => p.id === 'full') ? 'full' : (launchOptions?.profile ?? ''))
  const account = form.account ?? launchOptions?.account ?? recommendedId ?? ''
  const chosen = looks.find((look) => look.id === (run.codex ? 'codex' : account))
  const change = useChange(`new session in ${folder}`, onClose)

  const start = async () => {
    const r = await change.run<LaunchResult>('/api/launch', {
      folder,
      ...run.fields,
      ...(!run.codex && { profile, account }),
    })
    if (r?.ok) {
      const name = looks.find((look) => look.id === r.answer.account)?.name ?? r.answer.account
      const slow = r.answer.state === 'starting' ? ' It is still starting: look at its tab.' : ''
      onStarted({ text: `Started ${r.answer.name} on ${name}.${slow}`, tab: r.answer.tab })
    } else if (r && !r.seen) {
      onStarted({ error: true, text: `No new session in ${folder}: ${r.problem}` })
    }
  }

  return (
    <>
      <div className="na-veil" onClick={onClose} aria-hidden="true" />
      <section className="na" role="dialog" aria-labelledby="na-h" style={chosen ? { '--acc': chosen.hex } : undefined}>
        <div className="na-head">
          {chosen ? (
            <AccountIcon account={chosen} size={40} titled />
          ) : (
            <span className="noacc" style={{ width: 40, height: 40 }} />
          )}
          <div className="na-title">
            <h2 id="na-h">New session</h2>
            <div className="sub">
              {run.codex ? (
                'Codex · ChatGPT'
              ) : recommended ? (
                <>
                  Recommended <b style={{ color: recommended.hex }}>{recommended.name}</b>
                  {usable != null ? ` · ${pct(usable)} usable` : ''}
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
          {run.controls}
          <FolderField
            value={folder}
            onChange={(value) => {
              setForm((current) => ({ ...current, folder: value }))
            }}
          />
          {!run.codex && (
            <div className="na-two">
              <label className="field">
                Profile
                <select
                  value={profile}
                  onChange={(e) => {
                    const value = e.target.value
                    setForm((current) => ({ ...current, profile: value }))
                  }}
                >
                  {(launchOptions?.profiles ?? []).map((choice) => (
                    <option key={choice.id} value={choice.id} title={choice.about}>
                      {choice.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Account
                <select
                  value={account}
                  onChange={(e) => {
                    const value = e.target.value
                    setForm((current) => ({ ...current, account: value }))
                  }}
                >
                  {/* with no default the browser would show the first account as if it were picked */}
                  {!account && (
                    <option value="" disabled>
                      Pick an account
                    </option>
                  )}
                  <AccountOptions accounts={launchOptions?.accounts ?? []} looks={looks} />
                </select>
              </label>
            </div>
          )}
          <button
            ref={submit}
            type="submit"
            className="btn primary"
            disabled={change.busy || !run.ready || (!run.codex && !account)}
          >
            {change.busy ? 'Starting…' : 'Start session'}
          </button>
        </form>
        <ChangeStatus change={change} waiting={STILL_COMING} />
        {launchOptions?.error && <Status tone="alarm">{launchOptions.error}</Status>}
      </section>
    </>
  )
}
