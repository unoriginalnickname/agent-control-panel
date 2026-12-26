import { createContext, useContext } from 'react'
import type { Costs } from '../../api/types'
import type { AccountLook } from './accountView'
import type { IconTheme } from './iconThemes'

/** What every part of the page may need to know about the accounts. Made by useAccountsValue, provided in App. */
export interface Accounts {
  looks: readonly AccountLook[]
  /** How an agent with no account of its own (the everyday login) looks. */
  everyday: AccountLook
  /** The account the server recommends, also when its login is bad (its look then does not say `rec`). */
  recommendedId: string | undefined
  costs: Costs | null
  /** The user's setting: warn when usage left is under this many percent. */
  warnUnder: number
  /** The user's setting: how account icons are drawn. */
  iconTheme: IconTheme
  /** Ask the server for the state again, after something changed an account. */
  reload: () => unknown
}

export const AccountsContext = createContext<Accounts | null>(null)

export function useAccounts(): Accounts {
  const accounts = useContext(AccountsContext)
  if (!accounts) throw new Error('useAccounts needs an AccountsContext around it')
  return accounts
}
