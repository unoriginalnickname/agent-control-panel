import type { AccountSpend } from '../../api/types'
import { money } from '../../lib/fmt'
import { AccountCaption, AccountIcon } from './AccountIcon'
import type { AccountLook } from './accountView'
import { UsageBar } from './UsageBar'

export interface AccountRowProps {
  running: number | undefined
  account: AccountLook
  spend: AccountSpend | undefined
  spendNote: string | undefined
  /** Why the last Refresh got no numbers for it. */
  failed: string | undefined
  /** A log-in tab is being opened (for this or another account). */
  opening: string | null
  onLogin: () => void
}

/** One account with every detail: icon, state, plan, spend, both usage windows, Log in and the advice line. */
export function AccountRow({ account, running, spend, spendNote, failed, opening, onLogin }: AccountRowProps) {
  return (
    <div className="arow" style={{ '--acc': account.hex }}>
      <div className="acc-face">
        <AccountIcon account={account} size={38} titled />
      </div>
      <div className="who">
        <div className="nm">
          <b style={{ color: account.hex }}>{account.name}</b>
          <AccountCaption account={account} size={38} />
        </div>
        <div className="sub">
          <span>{account.program === 'codex' ? 'Codex' : 'Claude'}</span> ·{' '}
          <span>{running == null ? 'Count unknown' : `${running} running`}</span>
        </div>
        <div className="sub numbers">{account.numbers}</div>
      </div>
      <div className="account-plan">
        {account.rec && <div className="status ok">Recommended</div>}
        <div className="sub">{account.plan}</div>
        {spend && (
          <div className="sub" title={spendNote}>
            Spent today {money(spend.usd_today)}, 7 days {money(spend.usd_week)}
          </div>
        )}

        {failed && <div className="sub alarm">Refresh got no numbers: {failed}</div>}
      </div>
      {account.five !== 'none' && (
        <UsageBar
          className="five"
          label="5 hours left"
          value={account.five}
          sub={account.fiveSub}
          color="var(--accent)"
        />
      )}
      {account.week !== 'none' && (
        <UsageBar className="week" label="Week left" value={account.week} sub={account.weekSub} color="var(--ok)" />
      )}
      {!account.readOnly && (
        <button
          type="button"
          className={'btn ' + (account.bad ? 'danger' : 'ghost')}
          disabled={Boolean(opening)}
          onClick={onLogin}
        >
          {opening === account.id ? 'Opening…' : 'Log in'}
        </button>
      )}
      {account.advice && <div className={'advice ' + account.adviceTone}>{account.advice}</div>}
    </div>
  )
}
