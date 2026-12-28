import type { SheetKind, SheetRequest } from '../../api/types'

/**
 * The plug-in contract's messages (the page's half is public/connector.js, which documents each one).
 * Everything a framed page sends is untrusted: these guards turn it into typed values or reject it.
 */

/** An envelope on the wire: `{ hub: 1, type, data }`. */
export interface Envelope {
  hub: 1
  type: string
  data?: unknown
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

export function isEnvelope(v: unknown): v is Envelope {
  return isRecord(v) && v.hub === 1 && typeof v.type === 'string'
}

/** An account as a plug-in page gets it (the `accounts` message; see public/connector.js). */
export interface LinkAccount {
  id: string
  tag: string
  label: string
  colour: string
  status: string
  /** A still picture (data: URL) of the account's icon; null = none. */
  icon: string | null
}

/** One terminal tab as the terminal page reports it. */
export interface TermTab {
  id: string
  name: string
  /** The automatic name (what ran). */
  run?: string | undefined
  title?: string | undefined
  /** The owner's own name ('' = automatic). */
  label?: string | undefined
  /** Current role from the terminal registry, independent of the displayed name and parent. */
  role?: 'orchestrator' | undefined
  context?: { used: number; window: number | null } | undefined
  /** The account slot id; '' = the everyday login. */
  account: string
  alive: boolean
  exit?: number | null | undefined
  /** What the terminal server says its agent does: running, waiting (for an answer or more work), finished, ... */
  state?: string | undefined
  /** The tab that started it ('' = top level). */
  parent?: string | undefined
  unseen?: boolean | undefined
}

/** A Claude built-in sub-agent inside a tab. */
export interface TermSub {
  id: string
  parent: string
  type?: string | undefined
  description?: string | undefined
  state: string
}

/** The terminal's tab tree (`tabs` message), for the hub to draw. */
export interface TermTree {
  active: string | null
  tabs: TermTab[]
  subs: TermSub[]
  /** Tabs side by side in the grid ([] = one at a time). */
  view: string[]
  /** Tabs minimized to their title bar. */
  min: string[]
}

/** What the terminal shows now (`open` message). */
export interface OpenTab {
  id: string
  name: string
  account: string
  alive: boolean
}

const id = (v: unknown): string | undefined =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined

function termTab(v: unknown): TermTab | null {
  if (!isRecord(v)) return null
  const tabId = id(v.id)
  if (tabId === undefined) return null
  return {
    id: tabId,
    name: str(v.name) ?? tabId,
    run: str(v.run),
    title: str(v.title),
    label: str(v.label),
    role: v.alive === true && v.role === 'orchestrator' ? v.role : undefined,
    context:
      isRecord(v.context) && typeof v.context.used === 'number' && v.context.used > 0
        ? {
            used: v.context.used,
            window: typeof v.context.window === 'number' && v.context.window > 0 ? v.context.window : null,
          }
        : undefined,
    account: str(v.account) ?? '',
    alive: v.alive === true,
    exit: typeof v.exit === 'number' ? v.exit : null,
    state: str(v.state),
    parent: id(v.parent),
    unseen: v.unseen === true,
  }
}

function termSub(v: unknown): TermSub | null {
  if (!isRecord(v)) return null
  const subId = id(v.id)
  if (subId === undefined) return null
  return {
    id: subId,
    parent: id(v.parent) ?? '',
    type: str(v.type),
    description: str(v.description),
    state: str(v.state) ?? '',
  }
}

const notNull = <T>(v: T | null): v is T => v !== null

/** A `tabs` message as a tree, or null when it is not one. */
export function parseTree(v: unknown): TermTree | null {
  if (!isRecord(v) || !Array.isArray(v.tabs)) return null
  return {
    active: id(v.active) ?? null,
    tabs: v.tabs.map(termTab).filter(notNull),
    subs: Array.isArray(v.subs) ? v.subs.map(termSub).filter(notNull) : [],
    view: strList(v.view),
    min: strList(v.min),
  }
}

/** An `open` message, or null (nothing open, or not one). */
export function parseOpen(v: unknown): OpenTab | null {
  if (!isRecord(v)) return null
  const tabId = id(v.id)
  if (tabId === undefined) return null
  return { id: tabId, name: str(v.name) ?? tabId, account: str(v.account) ?? '', alive: v.alive === true }
}

const KINDS: readonly SheetKind[] = ['work', 'review', 'continue']

/** A `sheet` message: what to open the Start sheet with, or null when it is not an object. */
export function parseSheet(v: unknown): SheetRequest | null {
  if (!isRecord(v)) return null
  const card = typeof v.card === 'number' || typeof v.card === 'string' ? v.card : null
  const kind = KINDS.find((k) => k === v.kind) ?? null
  const handoff = str(v.handoff) ?? null
  return { card, kind, handoff }
}

/** The origin of a plug-in page, or null when it has no valid absolute address. */
export function pageOrigin(page: string | null | undefined): string | null {
  if (!page) return null
  try {
    return new URL(page).origin
  } catch {
    return null
  }
}
