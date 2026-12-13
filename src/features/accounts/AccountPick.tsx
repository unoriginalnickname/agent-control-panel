import type { LaunchAccount } from '../../api/types'
import { Planet } from '../3d/Planet'
import { accountChoice } from './accountChoice'
import { useAccounts } from './AccountsContext'
import type { AccountLook } from './accountView'

/** The chosen account under a dropdown: its planet, its name in its colour, and its state in one coloured line. */
export function AccountPick({ look, launch }: { look: AccountLook | undefined; launch: LaunchAccount | undefined }) {
  const { warnUnder } = useAccounts()
  if (!look) return null
  const choice = accountChoice(look, warnUnder, launch?.startable ?? true, launch?.reason)
  return (
    <div className={`pick ${choice.tone}`} aria-live="polite">
      <Planet id={look.id} hex={look.hex} size={22} label={look.name} />
      <span style={{ color: look.hex }}>{look.tag || look.name}</span>
      <span className="dot" />
      <span>{choice.text}</span>
    </div>
  )
}
