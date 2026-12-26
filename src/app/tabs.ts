import type { HubState, Plugin, TestRun } from '../api/types'

/** The colour of a tab's dot. */
export type Dot = 'ok' | 'warn' | 'alarm' | 'mut'

export interface TabInfo {
  id: string
  label: string
  dot: Dot
  count?: number | undefined
}

/** One of the hub's own tabs: its place in the tab bar. What it shows is rendered in App.tsx. */
interface CoreTab {
  id: string
  label: string
  /** The tab uses the full page width. */
  wide: boolean
  /** Its dot and count from the hub state, the plug-in the Agents tab runs (`terminal`) and the newest test runs. */
  badge: (
    state: HubState | null,
    terminal: Plugin | undefined,
    tests: readonly TestRun[],
  ) => Pick<TabInfo, 'dot' | 'count'>
}

/**
 * The hub's own tabs, in tab-bar order; every other plug-in with a page gets a tab after them. A new core tab is one
 * entry here plus its render in App.tsx.
 */
export const CORE_TABS: readonly CoreTab[] = [
  {
    id: 'agents',
    label: 'Agents',
    wide: true,
    // red while a login this hub can repair is broken (not a read-only account's), green while the terminal runs
    badge: (state, terminal) => ({
      dot: (state?.accounts?.slots ?? []).some((s) => !s.read_only && s.login_state !== 'ok')
        ? 'alarm'
        : terminal?.running
          ? 'ok'
          : 'mut',
    }),
  },
  {
    id: 'backlog',
    label: 'Backlog',
    wide: true,
    // the open cards of both boards; amber while one of them waits for the owner's look
    badge: (state) => {
      const { tiles, other } = state?.backlog ?? {}
      const waiting = [tiles, other].reduce((sum, t) => sum + (t?.your_look ?? 0), 0)
      return { dot: waiting ? 'warn' : 'ok', count: tiles?.open == null ? undefined : tiles.open + (other?.open ?? 0) }
    },
  },
  {
    id: 'todo',
    label: 'To-do',
    wide: false,
    badge: (state) => ({ dot: 'mut', count: state?.todo_now?.length }),
  },
  {
    id: 'tests',
    label: 'Tests',
    wide: true,
    // how many run now; the dot is the last ended run with pictures, amber when it failed (tests may fail on purpose)
    badge: (_state, _terminal, tests) => {
      const last = tests.find((r) => r.pictures && r.result !== 'running')?.result
      return {
        dot: last === 'pass' ? 'ok' : last === 'fail' ? 'warn' : 'mut',
        count: tests.filter((r) => r.result === 'running').length || undefined,
      }
    },
  },
  { id: 'stats', label: 'Stats', wide: true, badge: () => ({ dot: 'mut' }) },
]

/** Whether a tab uses the full page width (plug-in tabs do not). */
export const isWide = (id: string): boolean => CORE_TABS.some((t) => t.id === id && t.wide)

/** Old bookmarks that now mean the Agents tab. */
const LEGACY_HASHES: Record<string, string> = {
  '': 'agents',
  accounts: 'agents',
  terminals: 'agents',
  'agent-terminals': 'agents',
}

/** The tab an address hash names (`#backlog` -> backlog; old names -> agents). */
export const tabOf = (hash: string): string => LEGACY_HASHES[hash] ?? hash

/** The tab in the current address. */
export const tabFromLocation = (): string => tabOf(decodeURIComponent(location.hash.slice(1)))

/** The address for a tab: Agents is the plain page, the others a hash. */
export const hashFor = (id: string): string =>
  id === 'agents' ? location.pathname + location.search : `#${encodeURIComponent(id)}`

/** Every tab with its dot and count: the core tabs, then one per other plug-in (green while it runs). */
export function tabList(
  state: HubState | null,
  terminal: Plugin | undefined,
  others: readonly Plugin[],
  tests: readonly TestRun[] = [],
): TabInfo[] {
  return [
    ...CORE_TABS.map(({ id, label, badge }): TabInfo => ({ id, label, ...badge(state, terminal, tests) })),
    ...others.map((p): TabInfo => ({ id: p.id, label: p.name, dot: p.running ? 'ok' : 'mut' })),
  ]
}
