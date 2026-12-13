import { useMemo } from 'react'
import type { Costs, HubState } from '../../api/types'
import type { Accounts } from './AccountsContext'
import { accountLooks, everydayLook } from './accountView'

/** The value of AccountsContext; the same object until something in it changes. */
export function useAccountsValue(
  state: HubState | null,
  now: number,
  costs: Costs | null,
  reload: () => unknown,
  warnUnder: number,
): Accounts {
  const looks = useMemo(() => accountLooks(state, now), [state, now])
  const everyday = useMemo(() => everydayLook(state, looks), [state, looks])
  const recommendedId = state?.recommended?.id
  return useMemo(
    () => ({ looks, everyday, recommendedId, costs, reload, warnUnder }),
    [looks, everyday, recommendedId, costs, reload, warnUnder],
  )
}
