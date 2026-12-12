import { useState } from 'react'
import type { Driver, DriverRequest } from '../../api/types'
import { stamp } from '../../lib/fmt'
import { Planet } from '../3d/Planet'
import type { AccountLook } from '../accounts/accountView'
import { DecisionView } from './DecisionView'
import { DRIVER_TONE } from './driverOrder'

/**
 * One line per driver; a click opens the pause reason, its questions and the buttons (Pause needs a reason; Go;
 * Finish).
 */
export function DriverRow({
  d,
  act,
  busy,
  acc,
}: {
  d: Driver
  act: (req: DriverRequest) => void
  busy: boolean
  acc: AccountLook | undefined
}) {
  const [why, setWhy] = useState('')
  const [words, setWords] = useState<Record<string, string>>({})
  const asks = d.decisions.length
  return (
    <details className="driver">
      <summary>
        <Planet id={acc?.id} hex={acc?.hex} size={26} ring={false} label={acc?.name} />
        <span className="strong">TASK-{d.card}</span>
        <span className={'status ' + DRIVER_TONE[d.state]}>{d.state}</span>
        {d.jobs.total > 0 && (
          <span className="sub mono" title={`${d.jobs.done} of ${d.jobs.total} jobs done`}>
            {d.jobs.done}/{d.jobs.total}
          </span>
        )}
        {asks > 0 && (
          <span className="badge warn" title={asks === 1 ? '1 question for you' : `${asks} questions for you`}>
            {asks}
          </span>
        )}
      </summary>
      {d.account?.everyday && <div className="sub alarm">Ran on your everyday login.</div>}
      {d.pause && (
        <div className="sub">
          Paused {stamp(d.pause.at)}: {d.pause.why}
        </div>
      )}
      {d.decisions.map((q, i) => (
        <DecisionView
          // a decision has no id of its own; its place in the list is stable while the row is open
          key={`${i}:${q.job ?? ''}`}
          q={q}
          card={d.card}
          busy={busy}
          words={(q.job && words[q.job]) || ''}
          onWords={(v) => {
            if (q.job) setWords({ ...words, [q.job]: v })
          }}
          act={act}
        />
      ))}
      {d.state !== 'done' && (
        <div className="form-row tight">
          {d.state === 'running' && (
            <>
              <input
                placeholder="Why pause (needed)"
                aria-label="Why pause"
                value={why}
                onChange={(e) => {
                  setWhy(e.target.value)
                }}
              />
              <button
                type="button"
                className="btn small ghost"
                disabled={busy || !why.trim()}
                onClick={() => {
                  act({ card: d.card, op: 'pause', why })
                }}
              >
                Pause
              </button>
            </>
          )}
          {d.state === 'paused' && (
            <button
              type="button"
              className="btn small primary"
              disabled={busy}
              onClick={() => {
                act({ card: d.card, op: 'go' })
              }}
            >
              Go
            </button>
          )}
          {d.state !== 'finishing' && (
            <button
              type="button"
              className="btn small ghost"
              disabled={busy}
              onClick={() => {
                act({ card: d.card, op: 'finish' })
              }}
            >
              Finish
            </button>
          )}
        </div>
      )}
    </details>
  )
}
