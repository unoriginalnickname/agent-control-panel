import type { KeyboardEvent, MouseEvent } from 'react'
import type { TermSub } from '../../plugins/messages'
import type { PlacedRow } from './treeRows'

interface SubRowProps {
  row: PlacedRow
  s: TermSub
  active: boolean
  hex: string
  onPick: (e: MouseEvent | KeyboardEvent) => void
  onClose: () => void
}

/** A Claude built-in sub-agent: a moon that pulses while it runs; a click shows its transcript (read only). */
export function SubRow({ row, s, active, hex, onPick, onClose }: SubRowProps) {
  const run = s.state !== 'done'
  const name = s.description || s.type || row.id
  return (
    <div
      className={'at-row sub' + (active ? ' on' : '') + (run ? '' : ' ended')}
      data-id={row.id}
      data-depth={row.depth}
      data-kind="sub"
      style={{ height: row.h, paddingLeft: row.pad, '--acc': hex }}
    >
      <div
        className="at-body"
        role="button"
        tabIndex={0}
        aria-current={active || undefined}
        onClick={onPick}
        onKeyDown={onPick}
        title={`Built-in sub-agent ${s.type ?? ''}: ${s.description ?? ''} (${run ? 'running' : 'done'}). Click: its transcript, read only.`}
      >
        <span className={'moon' + (run ? ' run' : '')} />
        <span className="at-name">{name}</span>
        <span className="at-kind mono">{run ? 'running' : 'done'}</span>
      </div>
      {/* takes the row away; the sub-agent itself is not stopped */}
      <button
        type="button"
        className="at-x"
        aria-label={`Close the row of ${name}`}
        title="Take this row away"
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
