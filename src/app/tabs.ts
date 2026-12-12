import type { HubState, Plugin } from '../api/types'

/** The colour of a tab's dot. */
export type Dot = 'ok' | 'warn' | 'alarm' | 'mut'

export interface TabInfo {
  id: string
  label: string
  dot: Dot
  count?: number | undefined
}

/** The hub's own tabs; every other plug-in with a page gets a tab after them. */
export const CORE_TABS = [
  { id: 'agents', label: 'Agents' },
  { id: 'backlog', label: 'Backlog' },
  { id: 'todo', label: 'To-do' },
] as const

/** Old bookmarks that now mean the Agents tab. */
const OLD: Record<string, string> = {
  '': 'agents',
  accounts: 'agents',
  terminals: 'agents',
  'agent-terminals': 'agents',
}

/** The tab an address hash names (`#backlog` -> backlog; old names -> agents). */
export const tabOf = (hash: string): string => OLD[hash] ?? hash

/** The tab in the current address. */
export const tabFromLocation = (): string => tabOf(decodeURIComponent(location.hash.slice(1)))

/** The address for a tab: Agents is the plain page, the others a hash. */
export const hashFor = (id: string): string =>
  id === 'agents' ? location.pathname + location.search : `#${encodeURIComponent(id)}`

/**
 * Every tab with its dot and count: Agents is red while a login is broken, green while the terminal runs; Backlog is
 * amber while a card waits for review or is blocked.
 */
export function tabList(state: HubState | null, terminal: Plugin | undefined, others: readonly Plugin[]): TabInfo[] {
  const slots = state?.accounts?.slots ?? []
  const tiles = state?.backlog?.tiles
  const agentsDot: Dot = slots.some((s) => s.login_state !== 'ok') ? 'alarm' : terminal?.running ? 'ok' : 'mut'
  const backlogDot: Dot = (tiles?.awaiting_review ?? 0) + (tiles?.blocked ?? 0) ? 'warn' : 'ok'
  const core: TabInfo[] = CORE_TABS.map((t) => {
    if (t.id === 'agents') return { ...t, dot: agentsDot }
    if (t.id === 'backlog') return { ...t, dot: backlogDot, count: tiles?.open }
    return { ...t, dot: 'mut', count: state?.todo_now?.length }
  })
  return [...core, ...others.map((p): TabInfo => ({ id: p.id, label: p.name, dot: p.running ? 'ok' : 'mut' }))]
}
