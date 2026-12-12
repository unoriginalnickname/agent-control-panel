import type { AccountSpend } from '../../api/types'
import { money } from '../../lib/fmt'
import { Planet } from '../3d/Planet'
import type { AccountLook } from './accountView'
import { UsageBar } from './UsageBar'

export interface AccountRowProps {
  v: AccountLook
  spend: AccountSpend | undefined
  spendNote: string | undefined
  /** Why the last Refresh got no numbers for it. */
  failed: string | undefined
  /** A log-in tab is being opened (for this or another account). */
  opening: string | null
  onLogin: () => void
}

/** One account with every detail: planet, state, plan, spend, both usage windows, Log in and the advice line. */
export function AccountRow({ v, spend, spendNote, failed, opening, onLogin }: AccountRowProps) {
  return (
    <div className="arow" style={{ '--acc': v.hex }}>
      <Planet id={v.id} hex={v.hex} size={60} label={v.name} />
      <div className="who">
        <div className="nm">
          <b style={{ color: v.hex }}>{v.name}</b>
          <span className={'status ' + v.tone}>{v.status}</span>
        </div>
        <div className="sub">{v.plan}</div>
        {spend && (
          <div className="sub" title={spendNote}>
            Spent today {money(spend.usd_today)}, 7 days {money(spend.usd_week)}
          </div>
        )}
        <div className={'sub numbers' + (v.bad ? ' alarm' : '')}>{v.numbers}</div>
        {failed && <div className="sub alarm">Refresh got no numbers: {failed}</div>}
      </div>
      <UsageBar className="five" label="5 hours left" value={v.five} sub={v.fiveSub} color="var(--accent)" />
      <UsageBar className="week" label="Week left" value={v.week} sub={v.weekSub} color="var(--ok)" />
      <button
        type="button"
        className={'btn ' + (v.bad ? 'danger' : 'ghost')}
        disabled={Boolean(opening)}
        onClick={onLogin}
      >
        {opening === v.id ? 'Opening…' : 'Log in'}
      </button>
      {v.advice && <div className={'advice ' + v.adviceTone}>{v.advice}</div>}
    </div>
  )
}
