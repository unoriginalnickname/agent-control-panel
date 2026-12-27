import { useMemo, useState, type RefObject } from 'react'
import type { Plugin, TabCards } from '../../api/types'
import { useApi } from '../../hooks/useApi'
import { agentName, oneLine, shortName, wholeName, type AgentName } from './agentName'
import { parseOpen, parseTree, type OpenTab, type TermTree } from '../plugins/messages'
import { usePluginLink, type LinkHandlers, type LinkValues } from '../plugins/usePluginLink'

export interface Terminal {
  /** The terminal's tab tree, when the hub draws the list (the plug-in "uses" tablist); else null. */
  tree: TermTree | null
  voice: Record<string, string> | undefined
  agentIds: readonly string[] | null
  /** What each tab of the tree is called on the page. */
  names: ReadonlyMap<string, AgentName>
  /** What the terminal shows now. */
  open: OpenTab | null
  select: (id: string) => void
  close: (id: string) => void
  view: (v: 'all' | 'single') => void
  add: (id: string, at?: { x: number; y: number }) => void
  rename: (id: string, name: string) => void
  /** Only when the terminal can move a tab under another ("uses" parent). */
  move: ((id: string, parent: string) => void) | undefined
}

/**
 * The link to the terminal plug-in (the Agents tab's workspace): keeps it told whether it is shown, takes its tab tree
 * and open tab, and turns the hub list's clicks into messages to it.
 */
export function useTerminal(
  frame: RefObject<HTMLIFrameElement | null>,
  plugin: Plugin | undefined,
  values: LinkValues,
  shown: boolean,
  appHandlers: LinkHandlers,
): Terminal {
  const [tree, setTree] = useState<TermTree | null>(null)
  const [open, setOpen] = useState<OpenTab | null>(null)
  const uses = plugin?.uses ?? []
  // the hub draws the terminal's tab list when the plug-in says it can; else the page keeps its own
  const hubList = Boolean(plugin?.running) && uses.includes('tablist')
  const handlers = useMemo<LinkHandlers>(
    () => ({
      ...appHandlers,
      open: (d) => {
        setOpen(parseOpen(d))
      },
      tabs: (d) => {
        const t = parseTree(d)
        if (t) setTree(t)
      },
    }),
    [appHandlers],
  )
  // the ids are in the address so a new tab's card is asked for at once, not at the next poll
  const ids = tree?.tabs.map((t) => t.id).join(',') ?? ''
  const cards = useApi<TabCards>(`/api/tab-cards?tabs=${encodeURIComponent(ids)}`, 10000, hubList && ids !== '')
  const names = useMemo(
    () => new Map((tree?.tabs ?? []).map((t) => [t.id, agentName(t, cards.data?.tabs[t.id])])),
    [tree, cards.data],
  )
  // the terminal page's own title bars say the same as the list
  const titles = Object.fromEntries(
    [...names].map(([id, n]) => [id, { name: shortName(n), line: oneLine(n), hover: wholeName(n) }]),
  )
  const send = usePluginLink(
    frame,
    plugin,
    { ...values, shown, tablist: hubList ? 'hub' : undefined, names: titles },
    handlers,
  )
  const canMove = uses.includes('parent')
  return {
    tree: hubList ? tree : null,
    names,
    voice: cards.data?.voice,
    agentIds: cards.data?.agents ?? null,
    open,
    select: (id) => {
      send('select', { id })
    },
    close: (id) => {
      send('close', { id })
    },
    view: (v) => {
      send('view', v)
    },
    add: (id, at) => {
      send('add', { id, ...at })
    },
    rename: (id, name) => {
      send('rename', { id, name })
    },
    move: canMove
      ? (id, parent) => {
          send('parent', { id, parent })
        }
      : undefined,
  }
}
