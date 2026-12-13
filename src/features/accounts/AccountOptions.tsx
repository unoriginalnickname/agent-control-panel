import type { LaunchAccount } from '../../api/types'
import { accountChoice } from './accountChoice'
import { useAccounts } from './AccountsContext'
import type { AccountLook } from './accountView'

/**
 * The <option>s of an account dropdown: each says its state beside its name; one that cannot start is disabled.
 * `fallback` is said when the account has nothing to say (the Start sheet's "recommended").
 */
export function AccountOptions({
  accounts,
  looks,
  fallback,
}: {
  accounts: readonly LaunchAccount[]
  looks: readonly AccountLook[]
  fallback?: (account: LaunchAccount) => string
}) {
  const { warnUnder } = useAccounts()
  return (
    <>
      {accounts.map((account) => {
        const choice = accountChoice(
          looks.find((look) => look.id === account.id),
          warnUnder,
          account.startable,
          account.reason,
        )
        const said = choice.text || fallback?.(account) || ''
        return (
          <option key={account.id} value={account.id} disabled={!account.startable}>
            {account.label}
            {said ? ` · ${said}` : ''}
          </option>
        )
      })}
    </>
  )
}
