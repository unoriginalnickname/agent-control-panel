import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { vi } from 'vitest'
import { AccountsContext, type Accounts } from '../src/features/accounts/AccountsContext'
import { everydayLook } from '../src/features/accounts/accountView'
import { look } from './fixtures'

/** The value of AccountsContext: one good, recommended account unless `over` says otherwise. */
export function accounts(over: Partial<Accounts> = {}): Accounts {
  return {
    looks: [look()],
    everyday: everydayLook(null, []),
    recommendedId: 'a1',
    costs: null,
    reload: vi.fn(),
    warnUnder: 20,
    iconTheme: 'halo',
    ...over,
  }
}

/** render() inside AccountsContext; `rerender` keeps it. */
export function renderWithAccounts(ui: ReactElement, value: Accounts = accounts()): RenderResult {
  const wrapper = ({ children }: { children: ReactNode }) => <AccountsContext value={value}>{children}</AccountsContext>
  return render(ui, { wrapper })
}
