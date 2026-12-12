import type { DragEvent, KeyboardEvent, MouseEvent } from 'react'
import type { AccountLook } from '../../accounts/accountView'
import { EVERYDAY } from '../../accounts/accountView'
import { Planet } from '../../3d/Planet'
import type { TermTab } from '../../plugins/messages'
import { NameBox } from './NameBox'
import { Orbit, type Moon } from './Orbit'
import type { DropMark, PlacedRow } from './treeRows'

export interface TabRowProps {
  row: PlacedRow
  t: TermTab
  account: AccountLook | undefined
  hex: string
  moons: Moon[]
  /** Built-in sub-agents still running. */
  running: number
  active: boolean
  /** Its parent tab is gone: it stands at the top level as a planet. */
  orphan: boolean
  inGrid: boolean
  minimized: boolean
  moving: boolean
  mark: DropMark | null
  naming: boolean
  folded: boolean
  onPick: (e: MouseEvent | KeyboardEvent) => void
  onClose: () => void
  onAdd: (() => void) | undefined
  onStartRename: (() => void) | undefined
  onRenamed: (name: string | null) => void
  onDragStart: (e: DragEvent) => void
  onDragEnd: () => void
  onDragOver: (e: DragEvent) => void
  onDragLeave: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
}

export const tabStateText = (t: TermTab): string => {
  if (t.alive) return 'running'
  return t.exit != null ? `ended, exit ${t.exit}` : 'ended'
}

/**
 * One agent tab: its account's live planet (an agent started by another agent is a moon of its parent), its name
 * (double click renames), account tag and state; + shows it beside the others, × stops or closes it.
 */
export function TabRow(p: TabRowProps) {
  const { row, t, account, hex } = p
  const state = tabStateText(t)
  const who = account ? account.name : t.account
  const cls = [
    'at-row tab',
    p.active && 'on',
    !t.alive && 'ended',
    t.unseen && 'unseen',
    p.inGrid && 'inview',
    p.minimized && 'minimized',
    p.moving && 'moving',
    p.mark && `drop-${p.mark}`,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div
      className={cls}
      data-id={row.id}
      data-depth={row.depth}
      data-kind="tab"
      style={{ height: row.h, paddingLeft: row.pad, '--acc': hex }}
      draggable
      onDragStart={p.onDragStart}
      onDragEnd={p.onDragEnd}
      onDragOver={p.onDragOver}
      onDragLeave={p.onDragLeave}
      onDrop={p.onDrop}
    >
      <div
        className="at-body"
        role="button"
        tabIndex={0}
        aria-current={p.active || undefined}
        onClick={p.onPick}
        onKeyDown={p.onPick}
        title={`${t.name}: ${who}, ${state}${p.orphan ? ` (started from tab ${t.parent ?? ''}, which is gone)` : ''}`}
      >
        <span className="at-sys" style={{ width: row.size, height: row.size }}>
          {row.depth > 0 && !p.orphan ? (
            <span className={'moon tabmoon' + (t.alive ? ' run' : '')} role="img" aria-label={who} />
          ) : (
            <Planet id={t.account || EVERYDAY} hex={hex} size={row.size} label={who} />
          )}
          <Orbit size={row.size} moons={p.moons} />
        </span>
        <span className="at-text">
          {p.naming ? (
            <NameBox t={t} onDone={p.onRenamed} />
          ) : (
            <span
              className="at-name"
              onDoubleClick={
                p.onStartRename
                  ? (e) => {
                      e.stopPropagation()
                      p.onStartRename?.()
                    }
                  : undefined
              }
              title={p.onStartRename ? 'Double click to rename' : undefined}
            >
              {t.name}
            </span>
          )}
          <span className="at-meta mono">
            <b style={{ color: hex }}>{account?.tag ?? t.account}</b>
            <span className={t.alive ? 'ok' : 'mut'}>{state}</span>
            {p.running > 0 && <span>{p.running === 1 ? '1 sub-agent' : `${p.running} sub-agents`}</span>}
            {p.minimized && (
              <span className="mut" title="Minimized to its title bar: click to open it">
                minimized
              </span>
            )}
          </span>
        </span>
      </div>
      {p.onAdd && !p.folded && !p.inGrid && (
        <button
          type="button"
          className="at-add"
          aria-label={`Show ${t.name} beside the others`}
          title="Show beside the others (or drag it onto the terminal)"
          onClick={(e) => {
            e.stopPropagation()
            p.onAdd?.()
          }}
        >
          +
        </button>
      )}
      <button
        type="button"
        className="at-x"
        aria-label={`Close ${t.name}`}
        title={t.alive ? 'Stop this agent' : 'Close this tab'}
        onClick={(e) => {
          e.stopPropagation()
          p.onClose()
        }}
      >
        ×
      </button>
    </div>
  )
}
