import { createContext, useContext } from 'react'
import type { TabInfo } from './tabs'

/** The page's tabs, for the parts of the shell that draw or switch them. */
export interface Tabs {
  tabs: readonly TabInfo[]
  /** The id of the tab shown. */
  tab: string
  pick: (id: string) => void
}

export const TabsContext = createContext<Tabs | null>(null)

export function useTabs(): Tabs {
  const tabs = useContext(TabsContext)
  if (!tabs) throw new Error('useTabs needs a TabsContext around it')
  return tabs
}
