import { useEffect, useMemo } from 'react'
import type { Costs, HubState } from '../../api/types'
import type { Accounts } from './AccountsContext'
import { accountLooks, everydayLook } from './accountView'
import type { IconTheme } from './iconThemes'

/** The value of AccountsContext; the same object until something in it changes. */
export function useAccountsValue(
  state: HubState | null,
  now: number,
  costs: Costs | null,
  reload: () => unknown,
  warnUnder: number,
  iconTheme: IconTheme,
): Accounts {
  // A background reading should appear without waiting for the normal state poll.
  useEffect(() => {
    if (!state?.accounts?.slots.some((s) => s.checking) || document.hidden) return
    const timer = setTimeout(() => void reload(), 1200)
    return () => {
      clearTimeout(timer)
    }
  }, [state, reload])
  const looks = useMemo(() => accountLooks(state, now), [state, now])
  const everyday = useMemo(() => everydayLook(state, looks), [state, looks])
  const recommendedId = state?.recommended?.id
  return useMemo(
    () => ({ looks, everyday, recommendedId, costs, reload, warnUnder, iconTheme }),
    [looks, everyday, recommendedId, costs, reload, warnUnder, iconTheme],
  )
}
