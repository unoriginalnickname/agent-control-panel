import type { KeyboardEvent, MouseEvent } from 'react'
import type { TermSub, TermTab } from '../../plugins/messages'
import { shortName, type AgentName } from '../agentName'
import { useRowHeight } from './useRowHeight'
import type { PlacedRow } from './treeRows'

interface SubRowProps {
  row: PlacedRow
  sub: TermSub
  active: boolean
  hex: string
  /** The picked row: its whole description is written out. */
  open: boolean
  onHeight: (id: string, h: number) => void
  /** The tab it runs in. */
  of: TermTab | undefined
  ofName: AgentName | undefined
  onPick: (e: MouseEvent | KeyboardEvent) => void
  onClose: () => void
}

/** A Claude built-in sub-agent: a moon that glows while it runs; a click shows its transcript (read only). */
export function SubRow(props: SubRowProps) {
  const { row, sub, active, hex, open, of, ofName, onPick, onClose } = props
  const content = useRowHeight(row.id, open, props.onHeight)
  const running = sub.state !== 'done'
  const state = running ? 'running' : 'done'
  const name = sub.description || sub.type || row.id
  // its card number and start time are those of the agent it works for
  const works = of && ofName && `In ${[shortName(ofName), ofName.ref].filter(Boolean).join(' · ')}`
  // the whole name first
  const hover = [name, `Built-in sub-agent ${sub.type ?? ''}, ${state}. Click: its transcript, read only.`, works]
    .filter(Boolean)
    .join('\n')
  return (
    <div
      className={'at-row sub' + (active ? ' on' : '') + (running ? '' : ' ended')}
      data-id={row.id}
      data-depth={row.depth}
      data-kind="sub"
      style={{ ...(open ? { minHeight: row.h } : { height: row.h }), paddingLeft: row.pad, '--acc': hex }}
      title={hover}
    >
      <div
        ref={content}
        className="at-body"
        role="button"
        tabIndex={0}
        aria-current={active || undefined}
        aria-label={`${name}, ${state}`}
        onClick={onPick}
        onKeyDown={onPick}
      >
        <span className={'moon' + (running ? ' run' : '')} />
        <span className="at-name">{name}</span>
        <span className="at-kind mono">{state}</span>
      </div>
      {/* takes the row away; the sub-agent itself is not stopped */}
      <button
        type="button"
        className="at-x"
        aria-label={`Close the row of ${name}`}
        title={[name, works, 'Take this row away'].filter(Boolean).join('\n')}
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
      >
        ×
      </button>
    </div>
  )
}
