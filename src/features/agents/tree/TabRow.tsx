import { useId, type DragEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { AccountFacts, AccountIcon } from '../../accounts/AccountIcon'
import { useAccounts } from '../../accounts/AccountsContext'
import { facts, signalOf } from '../../accounts/accountSignal'
import type { AccountLook } from '../../accounts/accountView'
import type { TermTab } from '../../plugins/messages'
import { shortName, wholeName, type AgentName } from '../agentName'
import { NameBox } from './NameBox'
import { Orbit, type Moon } from './Orbit'
import type { DropMark, PlacedRow } from './treeRows'
import { useRowHeight } from './useRowHeight'

export interface TabRowProps {
  row: PlacedRow
  tab: TermTab
  name: AgentName
  /** The picked row: its whole name is written out. */
  open: boolean
  onHeight: (id: string, h: number) => void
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
const ORCHESTRATOR_JOB =
  'Assigns work, handles blockers and checks results. Workers investigate and implement changes. Fresh reviewers judge the result.'

export const tabStateText = (tab: TermTab): string => {
  if (tab.alive) return tab.state === 'waiting' ? 'waiting' : 'running'
  return tab.exit != null ? `ended, exit ${tab.exit}` : 'ended'
}

/** The exact count for the hover, and the share of the window where the program says how large it is. */
function contextTitle({ used, window }: { used: number; window: number | null }): string {
  const tokens = (n: number) => n.toLocaleString('en-US')
  return window
    ? `Context ${tokens(used)} / ${tokens(window)} tokens (${Math.round((100 * used) / window)}%)`
    : `Context ${tokens(used)} tokens`
}

/**
 * One agent tab: its account's icon (an agent started by another agent has a small moon of one), its name (double
 * click renames) and state, the account's tag and what is left of it; + shows it beside the others, × stops or closes.
 * A hover anywhere on the row gives the whole name; the picked row writes it out.
 */
export function TabRow(props: TabRowProps) {
  const { row, tab, name, account, hex, open } = props
  const content = useRowHeight(row.id, open, props.onHeight)
  const called = shortName(name)
  const orchestrator = tab.role === 'orchestrator'
  const jobId = useId()
  const state = tabStateText(tab)
  const who = account ? account.name : tab.account
  const { warnUnder } = useAccounts()
  const moon = row.depth > 0 && !props.orphan
  const size = moon ? MOON_ICON : row.size
  const left = account ? `\n${facts(signalOf(account, warnUnder))}` : ''
  // the name first, then everything else; a button adds what it does under it
  const hover = [
    wholeName(name),
    orchestrator && `Orchestrator\n${ORCHESTRATOR_JOB}`,
    `${who}, ${state}${props.orphan ? ` (started from tab ${tab.parent ?? ''}, which is gone)` : ''}${left}`,
    props.minimized && 'Minimized to its title bar: click to open it',
    props.onStartRename && 'Double click the name to rename',
  ]
    .filter(Boolean)
    .join('\n')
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
      style={{ ...(open ? { minHeight: row.h } : { height: row.h }), paddingLeft: row.pad, '--acc': hex }}
      title={hover}
      draggable
      onDragStart={props.onDragStart}
      onDragEnd={props.onDragEnd}
      onDragOver={props.onDragOver}
      onDragLeave={props.onDragLeave}
      onDrop={props.onDrop}
    >
      {orchestrator && (
        <span hidden id={jobId}>
          {ORCHESTRATOR_JOB}
        </span>
      )}
      <div
        ref={content}
        className="at-body"
        role="button"
        tabIndex={0}
        aria-current={props.active || undefined}
        aria-label={
          props.folded ? `${orchestrator ? 'Orchestrator, ' : ''}${called}, ${state}, ${who}${left}` : undefined
        }
        aria-describedby={orchestrator ? jobId : undefined}
        onClick={props.onPick}
        onKeyDown={props.onPick}
      >
        <span className="at-sys" style={{ width: row.size, height: row.size }}>
          <AccountIcon account={account} size={size} className={moon ? 'tabmoon' + (tab.alive ? ' run' : '') : ''} />
          <Orbit size={row.size} moons={props.moons} />
        </span>
        <span className="at-text">
          {orchestrator && <span className="at-role">Orchestrator</span>}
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
              >
                {name.kind ? (
                  <>
                    <span className="at-words">{name.words}</span>
                    <span className="at-job">: {name.kind}</span>
                  </>
                ) : (
                  name.words
                )}
              </span>
              <span className={'at-state mono ' + (state === 'waiting' ? 'wait' : tab.alive ? 'ok' : 'mut')}>
                {state}
              </span>
            </span>
          )}
          <span className="at-meta mono">
            {account ? <AccountFacts account={account} size={size} tag={account.tag} /> : <b>{tab.account}</b>}
            {tab.context && (
              <span title={contextTitle(tab.context)}>{Math.round(tab.context.used / 1000)}k context</span>
            )}
            {props.running > 0 && <span>{props.running === 1 ? '1 sub-agent' : `${props.running} sub-agents`}</span>}
            {props.minimized && <span className="mut">minimized</span>}
          </span>
          {open && (orchestrator || name.about || name.ref) && (
            <span className="at-more">
              <span>
                {orchestrator && <span aria-hidden="true">{ORCHESTRATOR_JOB}</span>}
                {name.about && <span>{name.about}</span>}
                {name.ref && <span className="at-ref mono">{name.ref}</span>}
              </span>
            </span>
          )}
        </span>
      </div>
      {props.onAdd && !props.folded && !props.inGrid && (
        <button
          type="button"
          className="at-add"
          aria-label={`Show ${called} beside the others`}
          title={`${wholeName(name)}\nShow beside the others (or drag it onto the terminal)`}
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
        aria-label={`Close ${called}`}
        title={`${wholeName(name)}\n${tab.alive ? 'Stop this agent' : 'Close this tab'}`}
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
