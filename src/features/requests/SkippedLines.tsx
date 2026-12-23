import type { SkippedLine } from '../../api/types'
import { whoAsked } from './requestText'

/** The lines in the form of a request that were not counted, folded away: how many, then each with its reason. */
export function SkippedLines({ lines, now }: { lines: readonly SkippedLine[]; now: number }) {
  if (lines.length === 0) return null
  return (
    <details className="requests-skipped">
      <summary className="sub">{lines.length === 1 ? '1 line' : `${lines.length} lines`} not counted</summary>
      <ul>
        {lines.map((x, i) => (
          <li key={i}>
            <span className="sub">{[x.why, whoAsked(x, now)].join(' · ')}</span>
            <div className="request-text">{x.text}</div>
          </li>
        ))}
      </ul>
    </details>
  )
}
