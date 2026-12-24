import { useState } from 'react'
import type { Notice } from '../../lib/notice'
import type { DriverResult, LaunchResult, SheetDraft, SheetRequest } from '../../api/types'
import { ChangeStatus } from '../../components/ChangeStatus'
import { Sheet } from '../../components/Sheet'
import { Status } from '../../components/Status'
import { useApi } from '../../hooks/useApi'
import { useChange, type Outcome } from '../../hooks/useChange'
import { money, plural, splitTitle, whoText } from '../../lib/fmt'
import { AccountOptions } from '../accounts/AccountOptions'
import { AccountPick } from '../accounts/AccountPick'
import { useAccounts } from '../accounts/AccountsContext'
import { FolderField } from '../agents/FolderField'
import { cardSpend, draftUrl, KIND_TITLE, requestName, STILL_COMING } from './sheetText'

type Field = 'account' | 'profile' | 'folder' | 'message'

export interface StartSheetProps {
  request: SheetRequest
  now: number
  /** Whether the server has drivers: only then can a work card start one. */
  drivers: boolean
  onClose: () => void
  onStarted: (n: Notice) => void
}

/**
 * The Start sheet: work on a card, review it, or continue from a handoff. The server drafts it (recommended account,
 * folder, a first message the owner may edit, who is on the card already); Start agent posts it. On a work card of the
 * first board (its cards are bare numbers) it can start the card's driver instead, when the server has drivers: they run
 * no other board's cards. A start is known by what the sheet is for (its draft's address), so a sheet that is closed and
 * opened again while its start is still coming says so, and only that sheet closes when it is there.
 */
export function StartSheet({ request, now, drivers, onClose, onStarted }: StartSheetProps) {
  const { looks, costs } = useAccounts()
  const { data, error } = useApi<SheetDraft>(draftUrl(request), 0)
  const [edits, setEdits] = useState<Partial<Record<Field, string>>>({})
  const change = useChange(draftUrl(request), onClose)

  const field = (k: Field): string => edits[k] ?? data?.[k] ?? ''
  const edit = (k: Field) => (x: string) => {
    setEdits({ ...edits, [k]: x })
  }
  const title = splitTitle(data?.title)
  const name = data?.card_id ?? requestName(request)
  const kind = data?.kind ?? request.kind
  const spent = cardSpend(costs, data?.card)

  const tell = <T,>(r: Outcome<T> | null, said: (answer: T) => Notice) => {
    if (r?.ok) onStarted(said(r.answer))
    else if (r && !r.seen) onStarted({ error: true, text: `${name} was not started: ${r.problem}` })
  }
  const startDriver = async () => {
    if (!data) return
    const body = { card: data.card, op: 'start', account: field('account') }
    tell(await change.run<DriverResult>('/api/driver', body), (r) => ({
      text: `Driver started on ${r.id} (${r.account ?? ''}).`,
    }))
  }
  const start = async () => {
    if (!data) return
    const body = {
      card: data.card,
      kind: data.kind,
      handoff: data.handoff,
      // left out unless somebody edited it: the server then drafts it for the card as it is now
      message: edits.message,
      account: field('account'),
      profile: field('profile'),
      folder: field('folder'),
    }
    tell(await change.run<LaunchResult>('/api/launch', body), (r) => ({
      text: `Started "${r.name}" in Agent terminals. The card shows it while it runs.`,
      tab: r.tab,
    }))
  }

  return (
    <Sheet labelledBy="sheet-h" onClose={onClose}>
      <div>
        <div className="sub">{kind ? KIND_TITLE[kind] : 'Start an agent'}</div>
        <h2 id="sheet-h" className="big">
          {name} {title.key}
        </h2>
        <div className="sub">
          {title.rest}
          {data?.card_status ? ` (${data.card_status})` : ''}
        </div>
      </div>
      {(error ?? data?.sheet_error) && <Status tone="alarm">{error ?? data?.sheet_error}</Status>}
      {spent && (
        <div className="sub">
          Spent on this card so far: <b className="mono">{money(spent.usd)}</b> in {plural(spent.sessions, 'session')}
          {spent.usd_week >= 0.01 ? `, ${money(spent.usd_week)} of it this week` : ''} (API-equivalent).
        </div>
      )}
      {data?.on_card?.length ? <Status tone="warn">Already on this card: {whoText(data.on_card, now)}</Status> : null}
      {data && !data.sheet_error && (
        <>
          <div className="form-row">
            <label className="field">
              Account
              <select
                value={field('account')}
                onChange={(e) => {
                  edit('account')(e.target.value)
                }}
              >
                {!data.account && <option value="">Let the hub pick</option>}
                <AccountOptions
                  accounts={data.accounts}
                  looks={looks}
                  fallback={(look) => (look.id === data.account ? 'recommended' : '')}
                />
              </select>
              <AccountPick
                look={looks.find((look) => look.id === field('account'))}
                launch={data.accounts.find((launch) => launch.id === field('account'))}
              />
            </label>
            <label className="field">
              Profile
              <select
                value={field('profile')}
                onChange={(e) => {
                  edit('profile')(e.target.value)
                }}
              >
                {data.profiles.map((p) => (
                  <option key={p.id} value={p.id} title={p.about}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <FolderField className="field grow2" value={field('folder')} onChange={edit('folder')} />
          </div>
          <label className="field">
            First message to the agent
            <textarea
              rows={7}
              value={field('message')}
              onChange={(e) => {
                edit('message')(e.target.value)
              }}
            />
          </label>
          <ChangeStatus change={change} waiting={STILL_COMING} />
          <div className="sheet-actions">
            {drivers && data.kind === 'work' && typeof data.card === 'number' && (
              <button
                type="button"
                className="btn ghost"
                disabled={change.busy}
                title="Runs the card's driver with the chosen account"
                onClick={() => void startDriver()}
              >
                Start driver instead
              </button>
            )}
            <span className="grow-r" />
            <button type="button" className="btn ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={change.busy || !field('message').trim()}
              onClick={() => void start()}
            >
              {change.busy ? 'Starting…' : 'Start agent'}
            </button>
          </div>
        </>
      )}
      {!data && !error && (
        <div className="sub">{request.card == null ? 'Reading the handoff…' : 'Reading the card…'}</div>
      )}
    </Sheet>
  )
}
