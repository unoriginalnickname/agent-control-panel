import type { AccountSpend } from '../../api/types'
import { money } from '../../lib/fmt'
import { AccountCaption, AccountIcon } from './AccountIcon'
import type { AccountLook } from './accountView'
import { UsageBar } from './UsageBar'

export interface AccountRowProps {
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
export function AccountRow({ account, spend, spendNote, failed, opening, onLogin }: AccountRowProps) {
  return (
    <div className="arow" style={{ '--acc': account.hex }}>
      <div className="acc-face">
        <AccountIcon account={account} size={60} titled />
        <AccountCaption account={account} size={60} />
      </div>
      <div className="who">
        <div className="nm">
          <b style={{ color: account.hex }}>{account.name}</b>
          <span className={'status ' + account.tone}>{account.status}</span>
        </div>
        <div className="sub">{account.plan}</div>
        {spend && (
          <div className="sub" title={spendNote}>
            Spent today {money(spend.usd_today)}, 7 days {money(spend.usd_week)}
          </div>
        )}
        <div className={'sub numbers' + (account.bad ? ' alarm' : '')}>{account.numbers}</div>
        {failed && <div className="sub alarm">Refresh got no numbers: {failed}</div>}
      </div>
      <UsageBar
        className="five"
        label="5 hours left"
        value={account.five}
        sub={account.fiveSub}
        color="var(--accent)"
      />
      <UsageBar className="week" label="Week left" value={account.week} sub={account.weekSub} color="var(--ok)" />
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
