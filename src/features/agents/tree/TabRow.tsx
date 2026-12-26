import type { DragEvent, KeyboardEvent, MouseEvent } from 'react'
import { AccountFacts, AccountIcon } from '../../accounts/AccountIcon'
import { useAccounts } from '../../accounts/AccountsContext'
import { facts, signalOf } from '../../accounts/accountSignal'
import type { AccountLook } from '../../accounts/accountView'
import type { TermTab } from '../../plugins/messages'
import { NameBox } from './NameBox'
import { Orbit, type Moon } from './Orbit'
import type { DropMark, PlacedRow } from './treeRows'

export interface TabRowProps {
  row: PlacedRow
  tab: TermTab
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

/** The width of a started agent's icon: a moon, smaller than the planet of the one that started it. */
const MOON_ICON = 14

export const tabStateText = (tab: TermTab): string => {
  if (tab.alive) return tab.state === 'waiting' ? 'waiting' : 'running'
  return tab.exit != null ? `ended, exit ${tab.exit}` : 'ended'
}

/**
 * One agent tab: its account's icon (an agent started by another agent has a small moon of one), its name (double
 * click renames) and state, the account's tag and what is left of it; + shows it beside the others, × stops or closes.
 */
export function TabRow(props: TabRowProps) {
  const { row, tab, account, hex } = props
  const state = tabStateText(tab)
  const who = account ? account.name : tab.account
  const { warnUnder } = useAccounts()
  const moon = row.depth > 0 && !props.orphan
  const size = moon ? MOON_ICON : row.size
  const left = account ? `\n${facts(signalOf(account, warnUnder))}` : ''
  const cls = [
    'at-row tab',
    props.active && 'on',
    !tab.alive && 'ended',
    tab.unseen && 'unseen',
    props.inGrid && 'inview',
    props.minimized && 'minimized',
    props.moving && 'moving',
    props.mark && `drop-${props.mark}`,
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
      onDragStart={props.onDragStart}
      onDragEnd={props.onDragEnd}
      onDragOver={props.onDragOver}
      onDragLeave={props.onDragLeave}
      onDrop={props.onDrop}
    >
      <div
        className="at-body"
        role="button"
        tabIndex={0}
        aria-current={props.active || undefined}
        onClick={props.onPick}
        onKeyDown={props.onPick}
        title={`${tab.name}: ${who}, ${state}${props.orphan ? ` (started from tab ${tab.parent ?? ''}, which is gone)` : ''}${left}`}
      >
        <span className="at-sys" style={{ width: row.size, height: row.size }}>
          <AccountIcon account={account} size={size} className={moon ? 'tabmoon' + (tab.alive ? ' run' : '') : ''} />
          <Orbit size={row.size} moons={props.moons} />
        </span>
        <span className="at-text">
          {props.naming ? (
            <NameBox tab={tab} onDone={props.onRenamed} />
          ) : (
            <span className="at-line">
              <span
                className="at-name"
                onDoubleClick={
                  props.onStartRename
                    ? (e) => {
                        e.stopPropagation()
                        props.onStartRename?.()
                      }
                    : undefined
                }
                title={props.onStartRename ? 'Double click to rename' : undefined}
              >
                {tab.name}
              </span>
              <span className={'at-state mono ' + (state === 'waiting' ? 'wait' : tab.alive ? 'ok' : 'mut')}>
                {state}
              </span>
            </span>
          )}
          <span className="at-meta mono">
            {account ? <AccountFacts account={account} size={size} tag={account.tag} /> : <b>{tab.account}</b>}
            {props.running > 0 && <span>{props.running === 1 ? '1 sub-agent' : `${props.running} sub-agents`}</span>}
            {props.minimized && (
              <span className="mut" title="Minimized to its title bar: click to open it">
                minimized
              </span>
            )}
          </span>
        </span>
      </div>
      {props.onAdd && !props.folded && !props.inGrid && (
        <button
          type="button"
          className="at-add"
          aria-label={`Show ${tab.name} beside the others`}
          title="Show beside the others (or drag it onto the terminal)"
          onClick={(e) => {
            e.stopPropagation()
            props.onAdd?.()
          }}
        >
          +
        </button>
      )}
      <button
        type="button"
        className="at-x"
        aria-label={`Close ${tab.name}`}
        title={tab.alive ? 'Stop this agent' : 'Close this tab'}
        onClick={(e) => {
          e.stopPropagation()
          props.onClose()
        }}
      >
        ×
      </button>
    </div>
  )
}
