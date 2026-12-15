import type { CheckAnswer } from '../../api/types'
import { useCheck } from './useCheck'

const timeOf = (at: number | null): string => (at === null ? 'never' : new Date(at * 1000).toTimeString().slice(0, 8))

/** What the check looked at, for the tooltip. */
function details({ at, every, pages, frames, renderer }: CheckAnswer): string {
  return [
    `The server checks itself and the terminal every ${every} s. Last check: ${timeOf(at)}`,
    `Open pages: ${pages}, with a terminal: ${frames}`,
    renderer
      ? `Terminal memory: ${Math.max(renderer.ws, renderer.private)} MB of ${renderer.limit} MB`
      : 'Terminal memory: no terminal found to measure',
  ].join('\n')
}

/**
 * The header's status of the server's always-on check: quiet with the time of the last check while all is well, red with
 * the reason when something is wrong, when the check does not run, or when the server does not answer. It polls and
 * re-renders by itself, so the header does not.
 */
export function CheckStatus({ offline }: { offline: boolean }) {
  const { answer, refused, silent } = useCheck()
  const wrong = [
    ...(offline || silent ? ['server not answering'] : []),
    ...(refused ? [`check not running: ${refused}`] : []),
    // an answer that a later failure made old says nothing about now
    ...(answer && !answer.ok && !silent && !refused ? answer.reasons : []),
  ]
  const title = answer ? details(answer) : undefined
  if (wrong.length) {
    return (
      <span className="check tag alarm" role="alert" title={title}>
        <i className="dot alarm" />
        <span>{wrong.join('; ')}</span>
      </span>
    )
  }
  return (
    <span className="check tag" title={title}>
      <i className={`dot ${answer ? 'ok' : 'mut'}`} />
      <span>{answer ? `check running ${timeOf(answer.at)}` : 'check: waiting for the server'}</span>
    </span>
  )
}
