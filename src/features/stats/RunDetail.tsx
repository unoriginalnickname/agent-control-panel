import type { AgentRun } from '../../api/types'
import { resetText } from '../../lib/fmt'
import { short } from './statsText'

/** One run opened: each compaction, the calls per tool and the largest tool results. */
export function RunDetail({ run, now }: { run: AgentRun; now: number }) {
  const tools = Object.entries(run.tools).sort((a, b) => b[1] - a[1])
  return (
    <div className="run-detail">
      <div>
        <h4>Compactions</h4>
        {run.compactions.length === 0 && <div className="sub">None</div>}
        <ol>
          {run.compactions.map((c, i) => (
            <li key={i}>
              {resetText(c.at, now)} {{ auto: 'automatic', manual: 'by hand', unknown: 'trigger unknown' }[c.trigger]}:{' '}
              {short(c.before)} → {short(c.after)}, {c.turns} turns {i ? 'after the one before' : 'after the start'}
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h4>Tool calls</h4>
        {tools.length === 0 && <div className="sub">None</div>}
        <ul>
          {tools.map(([name, n]) => (
            <li key={name}>
              {name}: {n}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h4>Largest results</h4>
        {run.big.length === 0 && <div className="sub">None</div>}
        <ul>
          {run.big.map((b, i) => (
            <li key={i}>
              {b.tool}: {short(b.chars)} characters
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
