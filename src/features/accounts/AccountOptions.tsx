import type { LaunchAccount } from '../../api/types'
import { accountChoice } from './accountChoice'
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
  fallback?: (a: LaunchAccount) => string
}) {
  return (
    <>
      {accounts.map((a) => {
        const c = accountChoice(
          looks.find((x) => x.id === a.id),
          a.startable,
          a.reason,
        )
        const said = c.text || fallback?.(a) || ''
        return (
          <option key={a.id} value={a.id} disabled={!a.startable}>
            {a.label}
            {said ? ` · ${said}` : ''}
          </option>
        )
      })}
    </>
  )
}
