import { useState, type DragEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { useStoredFlag } from '../../../hooks/useStoredFlag'
import { storage } from '../../../lib/storage'
import { useAccounts } from '../../accounts/AccountsContext'
import { EVERYDAY_HEX } from '../../accounts/accountView'
import type { TermTab, TermTree } from '../../plugins/messages'
import type { Moon } from './Orbit'
import { OrbitLines } from './OrbitLines'
import { SubRow } from './SubRow'
import { TabRow } from './TabRow'
import { byOrder, dropTarget, isUnder, moved, placeRows, treeRows, type DropMark, type PlacedRow } from './treeRows'
import { ViewSwitch } from './ViewSwitch'

const FOLD_KEY = 'hub-agent-tree-folded'
const ORDER_KEY = 'hub-agent-order'
/** The drag data of a row: the terminal's drop zone reads the tab id from it. */
export const DRAG_PREFIX = 'agent-tab:'

const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

export interface AgentTreeProps {
  tree: TermTree
  /** Show a tab (or a sub-agent's transcript). */
  onPick: (id: string) => void
  /** Stop / close a tab, or take a sub-agent's row away. */
  onClose: (id: string) => void
  onView?: ((v: 'all' | 'single') => void) | undefined
  /** Put a tab in the grid. */
  onAdd?: ((id: string) => void) | undefined
  onRename?: ((id: string, name: string) => void) | undefined
  /** Make a tab another one's child ('' = top level); only when the terminal supports it. */
  onMove?: ((id: string, parent: string) => void) | undefined
  /** A row starts (id) or stops (null) being dragged. */
  onDrag?: ((id: string | null) => void) | undefined
  onNew?: (() => void) | undefined
  adding?: boolean
}

/** A pick by click, Enter or Space (a key event carries `key`). */
const isPick = (e: MouseEvent | KeyboardEvent): boolean => !('key' in e) || e.key === 'Enter' || e.key === ' '

/**
 * The agent list beside the terminal, drawn by the hub from the terminal page's `tabs` message. Each agent is its
 * account's live planet; an agent it started is a smaller planet under it with an orbit line to its parent; a Claude
 * built-in sub-agent is a moon. Rows can be dragged to reorder among siblings, onto the middle of another row to
 * become its child, or onto the terminal to show side by side. Folds to the planets alone.
 */
export function AgentTree(props: AgentTreeProps) {
  const { tree, onPick, onClose, onView, onAdd, onRename, onMove, onDrag, onNew, adding } = props
  const { looks, everyday } = useAccounts()
  const [naming, setNaming] = useState<string | null>(null)
  const [order, setOrder] = useState<string[]>(() => storage.getJson(ORDER_KEY, [], isStringList))
  const [moving, setMoving] = useState<string | null>(null)
  const [mark, setMark] = useState<{ id: string; to: DropMark | null } | null>(null)
  const [folded, fold] = useStoredFlag(FOLD_KEY)

  const { tabs, subs } = tree
  const { at, rows, height } = placeRows(treeRows(byOrder(tabs, order), subs), folded ? 6 : 22)
  const accountOf = (id: string | undefined) => (id ? looks.find((look) => look.id === id) : everyday) // '' = the everyday login
  const tabOf = (r: PlacedRow): TermTab | undefined => {
    const row = r.kind === 'tab' ? r : r.parent ? at.get(r.parent) : undefined
    return row?.kind === 'tab' ? row.tab : undefined
  }
  const hexOf = (r: PlacedRow) => accountOf(tabOf(r)?.account)?.hex ?? EVERYDAY_HEX
  const running = tabs.filter((t) => t.alive).length
  const inView = new Set(tree.view)
  const grid = inView.size > 1
  const allIn = tabs.filter((t) => t.alive).every((t) => inView.has(t.id))
  const mins = new Set(tree.min)
  const movingRow = moving ? at.get(moving) : undefined

  const dragEnd = () => {
    setMoving(null)
    setMark(null)
    onDrag?.(null)
  }
  const isSibling = (r: PlacedRow) =>
    Boolean(movingRow && moving !== r.id && (movingRow.parent ?? null) === (r.parent ?? null))
  // not its parent already, and neither itself nor under it (a loop)
  const canAdopt = (r: PlacedRow) =>
    Boolean(onMove && moving && movingRow && r.kind === 'tab' && r.tab.alive && movingRow.parent !== r.id) &&
    !isUnder(at, r.id, moving ?? '')
  const dropAt = (r: PlacedRow, e: DragEvent): DropMark | null => {
    const b = e.currentTarget.getBoundingClientRect()
    return dropTarget((e.clientY - b.top) / b.height, canAdopt(r), isSibling(r))
  }
  // a click on the row already open sends nothing: the page would focus its terminal again and take the focus from a
  // name box being opened by a double click
  const pick = (id: string) => (e: MouseEvent | KeyboardEvent) => {
    if (!isPick(e)) return
    e.preventDefault()
    if (tree.active !== id || 'key' in e) onPick(id)
  }

  const tabRow = (r: PlacedRow & { kind: 'tab' }) => {
    const tab = r.tab
    const account = accountOf(tab.account)
    const moons: Moon[] = [
      ...tabs
        .filter((k) => k.parent === tab.id && at.has(k.id))
        .map((k) => ({ id: k.id, hex: accountOf(k.account)?.hex ?? EVERYDAY_HEX, live: k.alive })),
      ...subs
        .filter((x) => x.parent === tab.id)
        .map((x) => ({ id: x.id, hex: '#ffffff', live: x.state !== 'done', sub: true })),
    ]
    return (
      <TabRow
        key={r.id}
        row={r}
        tab={tab}
        account={account}
        hex={hexOf(r)}
        moons={moons}
        running={subs.filter((s) => s.parent === tab.id && s.state !== 'done').length}
        active={tree.active === r.id}
        orphan={Boolean(tab.parent && !at.has(tab.parent))}
        inGrid={grid && inView.has(tab.id)}
        minimized={mins.has(tab.id)}
        moving={moving === tab.id}
        mark={mark?.id === tab.id ? mark.to : null}
        naming={naming === tab.id}
        folded={folded}
        onPick={pick(r.id)}
        onClose={() => {
          if (tab.alive && !window.confirm(`Stop ${tab.name}? (the agent is killed)`)) return
          onClose(tab.id)
        }}
        onAdd={
          onAdd &&
          (() => {
            onAdd(tab.id)
          })
        }
        onStartRename={
          onRename &&
          (() => {
            setNaming(tab.id)
          })
        }
        onRenamed={(name) => {
          setNaming(null)
          if (name !== null && name !== (tab.label ?? '')) onRename?.(tab.id, name)
        }}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', DRAG_PREFIX + tab.id)
          e.dataTransfer.effectAllowed = 'copyMove'
          setMoving(tab.id)
          onDrag?.(tab.id)
        }}
        onDragEnd={dragEnd}
        onDragOver={(e) => {
          const to = dropAt(r, e)
          if (!to) {
            if (mark?.id === r.id) setMark(null)
            return
          }
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
          if (mark?.id !== r.id || mark.to !== to) setMark({ id: r.id, to })
        }}
        onDragLeave={(e) => {
          const to = e.relatedTarget
          if (!(to instanceof Node && e.currentTarget.contains(to)) && mark?.id === r.id) setMark(null)
        }}
        onDrop={(e) => {
          const to = dropAt(r, e)
          if (!to || !moving) return
          e.preventDefault()
          if (to === 'in') onMove?.(moving, r.id)
          else {
            const next = moved(tabs, subs, order, moving, r.id, to === 'a')
            setOrder(next)
            storage.set(ORDER_KEY, JSON.stringify(next))
          }
          dragEnd()
        }}
      />
    )
  }

  return (
    <nav className={'atree' + (folded ? ' folded' : '')} aria-label="Agent tabs">
      <div className="at-head">
        {!folded && <h2>Agents</h2>}
        {!folded && (
          <span className="mono sub" title={`${running} running, ${tabs.length - running} ended`}>
            {running}/{tabs.length}
          </span>
        )}
        <button
          type="button"
          className="at-fold"
          onClick={fold}
          aria-label={folded ? 'Widen the agent list' : 'Fold the agent list to its planets'}
          title={folded ? 'Widen the list' : 'Fold the list to the planets'}
        >
          {folded ? '›' : '‹'}
        </button>
      </div>
      {onView && !folded && (running > 1 || grid) && (
        <ViewSwitch grid={grid} allIn={allIn} inView={inView.size} onView={onView} />
      )}
      {onNew && (
        <button
          type="button"
          className={'at-new' + (adding ? ' on' : '')}
          onClick={onNew}
          aria-haspopup="dialog"
          aria-expanded={Boolean(adding)}
          title="Start a new agent (recommended account, lean, your folder)"
        >
          <span className="at-plus" aria-hidden="true">
            +
          </span>
          {!folded && <span>New agent</span>}
        </button>
      )}
      <div className="at-rows" style={{ height }}>
        <OrbitLines rows={rows} at={at} height={height} hexOf={hexOf} />
        {rows.map((r) =>
          r.kind === 'sub' ? (
            <SubRow
              key={r.id}
              row={r}
              sub={r.sub}
              active={tree.active === r.id}
              hex={hexOf(r)}
              onPick={pick(r.id)}
              onClose={() => {
                onClose(r.id)
              }}
            />
          ) : (
            tabRow(r)
          ),
        )}
      </div>
      {onMove && moving && movingRow?.parent && (
        <div
          className={'at-top' + (mark?.id === '' ? ' over' : '')}
          title="Drop here: no parent"
          onDragOver={(e) => {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'move'
            if (mark?.id !== '') setMark({ id: '', to: null })
          }}
          onDragLeave={() => {
            setMark(null)
          }}
          onDrop={(e) => {
            e.preventDefault()
            onMove(moving, '')
            dragEnd()
          }}
        >
          {folded ? 'top' : 'Drop here: top level'}
        </div>
      )}
      {!rows.length && !folded && <div className="sub at-empty">No agent tabs yet.</div>}
    </nav>
  )
}
