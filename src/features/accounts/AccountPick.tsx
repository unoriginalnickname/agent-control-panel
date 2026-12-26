import type { LaunchAccount } from '../../api/types'
import { AccountIcon } from './AccountIcon'
import { accountChoice } from './accountChoice'
import { useAccounts } from './AccountsContext'
import type { AccountLook } from './accountView'

/** The chosen account under a dropdown: its icon, its name in its colour, and its state in one coloured line. */
export function AccountPick({ look, launch }: { look: AccountLook | undefined; launch: LaunchAccount | undefined }) {
  const { warnUnder } = useAccounts()
  if (!look) return null
  const choice = accountChoice(look, warnUnder, launch?.startable ?? true, launch?.reason)
  return (
    <div className={`pick ${choice.tone}`} aria-live="polite">
      <AccountIcon account={look} size={22} titled />
      <span style={{ color: look.hex }}>{look.tag || look.name}</span>
      <span className="dot" />
      <span>{choice.text}</span>
    </div>
  )
}
