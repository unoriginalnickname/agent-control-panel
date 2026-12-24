import type { TestRun } from '../../api/types'
import { resetText } from '../../lib/fmt'
import './tests.css'

const RESULT = {
  running: { word: 'Running', tone: 'mut' },
  pass: { word: 'Passed', tone: 'ok' },
  fail: { word: 'Failed', tone: 'warn' },
  stopped: { word: 'Stopped', tone: 'mut' },
} as const

/** `42 s`, or whole minutes from a minute and a half. */
const took = (s: number): string => (s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`)

const nameOf = (r: TestRun): string => (r.card ? `${r.card}, ${r.name}` : r.name)

function RunLine({ run, now }: { run: TestRun; now: number }) {
  const { word, tone } = RESULT[run.result]
  return (
    <>
      <span className="sub">{resetText(run.at, now)}</span>
      <span className={`status ${tone}`}>
        <span className="dot" />
        {word}
      </span>
      <span className="tests-what" title={run.title || undefined}>
        <b>{nameOf(run)}</b>
        {run.title && ` ${run.title}`}
        {run.fail && <span className="tests-fail">{run.fail}</span>}
      </span>
      <span className="sub">{run.seconds == null ? '' : took(run.seconds)}</span>
    </>
  )
}

export interface TestsTabProps {
  shown: boolean
  /** The newest runs, newest first; null until the server answered. */
  runs: readonly TestRun[] | null
  error: string | null
  now: number
  /** The run picked by hand; null = the newest one with a page, also when a newer one starts. */
  picked: string | null
  onPick: (id: string | null) => void
}

/**
 * The Tests tab: the newest runs, and under them the result page of one of them in a frame. That page renews itself
 * while its run goes, so the frame is never reloaded from here.
 */
export function TestsTab({ shown, runs, error, now, picked, onPick }: TestsTabProps) {
  const newest = runs?.find((r) => r.page)
  const current = runs?.find((r) => r.page && r.id === picked) ?? newest
  return (
    <div className="tests-tab" hidden={!shown}>
      <section className="panel tests-list" aria-label="Test runs">
        {error && <div className="sub tests-say">Not read: {error}</div>}
        {!runs && !error && <div className="sub tests-say">Reading the test runs…</div>}
        {runs?.length === 0 && <div className="sub tests-say">No tests have run yet.</div>}
        <ul>
          {runs?.map((r) => (
            <li key={r.id}>
              {r.page ? (
                <button
                  type="button"
                  className="tests-row"
                  aria-pressed={r === current}
                  onClick={() => {
                    // back on the newest one: go on with the next one that starts
                    onPick(r === newest ? null : r.id)
                  }}
                >
                  <RunLine run={r} now={now} />
                </button>
              ) : (
                <div className="tests-row">
                  <RunLine run={r} now={now} />
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      {current?.page ? (
        <iframe
          key={current.id} // a new frame per run: a new address in the old one would add a step to the Back button
          title={`Result page: ${nameOf(current)}`}
          src={current.page}
          className="plugin-frame"
        />
      ) : (
        runs && <div className="sub tests-say">No run in this list has a page with pictures.</div>
      )}
    </div>
  )
}
