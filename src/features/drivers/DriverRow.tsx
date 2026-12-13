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
  driver,
  onAct,
  busy,
  account,
}: {
  driver: Driver
  onAct: (req: DriverRequest) => void
  busy: boolean
  account: AccountLook | undefined
}) {
  const [why, setWhy] = useState('')
  const [words, setWords] = useState<Record<string, string>>({})
  const asks = driver.decisions.length
  return (
    <details className="driver">
      <summary>
        <Planet id={account?.id} hex={account?.hex} size={26} ring={false} label={account?.name} />
        <span className="strong">TASK-{driver.card}</span>
        <span className={'status ' + DRIVER_TONE[driver.state]}>{driver.state}</span>
        {driver.jobs.total > 0 && (
          <span className="sub mono" title={`${driver.jobs.done} of ${driver.jobs.total} jobs done`}>
            {driver.jobs.done}/{driver.jobs.total}
          </span>
        )}
        {asks > 0 && (
          <span className="badge warn" title={asks === 1 ? '1 question for you' : `${asks} questions for you`}>
            {asks}
          </span>
        )}
      </summary>
      {driver.account?.everyday && <div className="sub alarm">Ran on your everyday login.</div>}
      {driver.pause && (
        <div className="sub">
          Paused {stamp(driver.pause.at)}: {driver.pause.why}
        </div>
      )}
      {driver.decisions.map((decision, i) => (
        <DecisionView
          // a decision has no id of its own; its place in the list is stable while the row is open
          key={`${i}:${decision.job ?? ''}`}
          decision={decision}
          card={driver.card}
          busy={busy}
          words={(decision.job && words[decision.job]) || ''}
          onWords={(text) => {
            if (decision.job) setWords({ ...words, [decision.job]: text })
          }}
          onAct={onAct}
        />
      ))}
      {driver.state !== 'done' && (
        <div className="form-row tight">
          {driver.state === 'running' && (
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
                  onAct({ card: driver.card, op: 'pause', why })
                }}
              >
                Pause
              </button>
            </>
          )}
          {driver.state === 'paused' && (
            <button
              type="button"
              className="btn small primary"
              disabled={busy}
              onClick={() => {
                onAct({ card: driver.card, op: 'go' })
              }}
            >
              Go
            </button>
          )}
          {driver.state !== 'finishing' && (
            <button
              type="button"
              className="btn small ghost"
              disabled={busy}
              onClick={() => {
                onAct({ card: driver.card, op: 'finish' })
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
