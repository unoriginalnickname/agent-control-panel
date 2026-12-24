/**
 * What the demo's stand-in plug-in pages (public/demo/*.html) read from the page that frames them. They are served
 * from the same origin, so they reach it as `window.parent.acpDemo`; the real hub's plug-ins talk to their own
 * servers instead. Only the plug-in contract's messages (public/connector.js) cross between page and hub.
 */
export interface DemoTab {
  id: string
  name: string
  /** The account id ('' = the everyday login). */
  account: string
  /** The tab that started it ('' = top level). */
  parent: string
  alive: boolean
  exit?: number | null
  /** The card it works on, when that work can be sent to review (the pane then offers the Start sheet). */
  reviewCard?: number
  /** What the agent prints, line by line (the page types it out). */
  lines: string[]
}

export interface DemoSub {
  id: string
  parent: string
  type: string
  description: string
  state: string
}

export interface DemoTerminal {
  tabs: DemoTab[]
  subs: DemoSub[]
  /** Tabs side by side at the start. */
  view: string[]
  active: string
}

export interface BoardCard {
  n: number
  title: string
  status: string
  label: string
  waiting: boolean
}

export interface DemoBridge {
  terminal: () => DemoTerminal
  /** Calls `fn` for each tab the hub starts (New agent, Log in, a Start sheet); returns the unsubscribe. */
  onSpawn: (fn: (tab: DemoTab) => void) => () => void
  /** The board's columns, in their order (api/columns.ts). */
  columns: readonly string[]
  board: () => BoardCard[]
}

declare global {
  interface Window {
    acpDemo?: DemoBridge
  }
}
