import type { TermSub, TermTab } from '../../plugins/messages'

/** One row of the agent list: a terminal tab, or a built-in sub-agent one step in under its tab. */
export type TreeRow =
  | { kind: 'tab'; id: string; tab: TermTab; depth: number; parent: string | null }
  | { kind: 'sub'; id: string; sub: TermSub; depth: number; parent: string }

/** The owner's own order of the rows: tabs in `order` first, in that order; the rest keep the server's order. */
export function byOrder(tabs: readonly TermTab[], order: readonly string[]): TermTab[] {
  const at = (id: string) => {
    const i = order.indexOf(id)
    return i < 0 ? 1e9 : i
  }
  return tabs.slice().sort((a, b) => at(a.id) - at(b.id))
}

/**
 * The list order: each tab, then (one step in) its built-in sub-agents, then the tabs it started. A tab whose parent
 * is gone stands at the top level, never hidden; a loop of parents (never made by the server) is still shown.
 */
export function treeRows(tabs: readonly TermTab[], subs: readonly TermSub[]): TreeRow[] {
  const ids = new Set(tabs.map((t) => t.id))
  const kids = new Map<string, TermTab[]>()
  const roots: TermTab[] = []
  for (const t of tabs) {
    if (t.parent && ids.has(t.parent) && t.parent !== t.id) {
      const list = kids.get(t.parent) ?? []
      list.push(t)
      kids.set(t.parent, list)
    } else roots.push(t)
  }
  const out: TreeRow[] = []
  const seen = new Set<string>()
  const walk = (tab: TermTab, depth: number, parent: string | null) => {
    if (seen.has(tab.id)) return
    seen.add(tab.id)
    out.push({ kind: 'tab', id: tab.id, tab, depth, parent })
    for (const sub of subs)
      if (sub.parent === tab.id) out.push({ kind: 'sub', id: sub.id, sub, depth: depth + 1, parent: tab.id })
    for (const child of kids.get(tab.id) ?? []) walk(child, depth + 1, tab.id)
  }
  for (const root of roots) walk(root, 0, null)
  // whatever no root leads to (a loop of parents)
  for (const tab of tabs) walk(tab, 0, null)
  return out
}

/** The order after moving tab `id` before (or `after`) tab `to`: the whole list in its shown order, kept as a whole. */
export function moved(
  tabs: readonly TermTab[],
  subs: readonly TermSub[],
  order: readonly string[],
  id: string,
  to: string,
  after: boolean,
): string[] {
  const ids = treeRows(byOrder(tabs, order), subs)
    .filter((r) => r.kind === 'tab' && r.id !== id)
    .map((r) => r.id)
  const i = ids.indexOf(to)
  if (i < 0) return [...order]
  ids.splice(after ? i + 1 : i, 0, id)
  return ids
}

/** Row heights (px): the orbit lines are drawn from them. */
export const ROW_H = { root: 56, child: 46, sub: 30 } as const
/** Icon size by depth (deeper = smaller), and a sub-agent's moon. */
export const PLANET_SIZE = [30, 24, 20] as const
export const MOON_SIZE = 10

/** A row with its place in the list (px). */
export type PlacedRow = TreeRow & { h: number; size: number; pad: number; y: number; cx: number; cy: number }

/**
 * Every row's height, planet size, indent and centre; `step` is the indent per level, `tall` the one row that unfolded
 * and how tall it came out.
 */
export function placeRows(
  rows: readonly TreeRow[],
  step: number,
  tall?: { id: string; h: number } | null,
): { at: Map<string, PlacedRow>; rows: PlacedRow[]; height: number } {
  let y = 0
  const at = new Map<string, PlacedRow>()
  const placed = rows.map((r) => {
    const sub = r.kind === 'sub'
    const base = sub ? ROW_H.sub : r.depth ? ROW_H.child : ROW_H.root
    const low = !sub && r.tab.role === 'orchestrator' ? base + 20 : base
    const h = tall?.id === r.id ? Math.max(low, tall.h) : low
    const size = sub ? MOON_SIZE : (PLANET_SIZE[Math.min(r.depth, PLANET_SIZE.length - 1)] ?? MOON_SIZE)
    const pad = 16 + step * r.depth
    const p: PlacedRow = { ...r, h, size, pad, y, cx: pad + size / 2 + (sub ? 2 : 0), cy: y + h / 2 }
    at.set(r.id, p)
    y += h
    return p
  })
  return { at, rows: placed, height: y }
}

/** Whether `id` is `ancestor` or under it (following parents, at most 50 steps). */
export function isUnder(at: ReadonlyMap<string, PlacedRow>, id: string, ancestor: string): boolean {
  let q: string | null | undefined = id
  for (let n = 0; q && n < 50; n++) {
    if (q === ancestor) return true
    q = at.get(q)?.parent
  }
  return false
}

/** Where a drop on a row lands: `'in'` (becomes its child), `'a'` after it, `'b'` before it, or nowhere. */
export type DropMark = 'in' | 'a' | 'b'

/**
 * Dropped on the middle half of a row, a tab becomes that agent's child (when it may); on the outer quarters of a
 * sibling row it moves before / after it. `y` is the pointer's height in the row, 0..1.
 */
export function dropTarget(y: number, canAdopt: boolean, isSibling: boolean): DropMark | null {
  if (y >= 0.25 && y <= 0.75 && canAdopt) return 'in'
  if (!isSibling) return null
  return y > 0.5 ? 'a' : 'b'
}
