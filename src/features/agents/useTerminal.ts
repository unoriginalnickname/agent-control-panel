import { useMemo, useState, type RefObject } from 'react'
import type { Plugin } from '../../api/types'
import { parseOpen, parseTree, type OpenTab, type TermTree } from '../plugins/messages'
import { usePluginLink, type LinkHandlers, type LinkValues } from '../plugins/usePluginLink'

export interface Terminal {
  /** The terminal's tab tree, when the hub draws the list (the plug-in "uses" tablist); else null. */
  tree: TermTree | null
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
  const send = usePluginLink(frame, plugin, { ...values, shown, tablist: hubList ? 'hub' : undefined }, handlers)
  const canMove = uses.includes('parent')
  return {
    tree: hubList ? tree : null,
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
