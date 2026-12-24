import { useEffect, useState } from 'react'
import type { TestRun } from '../../api/types'
import { isStringList, storage } from '../../lib/storage'
import './tests.css'

const SEEN_KEY = 'hubTestsSeen'
/** How many runs are remembered; far more than ever run at once. */
const KEPT = 30

/**
 * Says once per run that tests with pictures are running. It only stands there: it never takes the focus, changes the
 * tab or opens a window. A run is seen once the Tests tab was open or the notice was answered; the notice also goes
 * when the run ends.
 */
export function TestsNotice({
  runs,
  open,
  onShow,
}: {
  runs: readonly TestRun[]
  /** The Tests tab is in view. */
  open: boolean
  onShow: () => void
}) {
  const [seen, setSeen] = useState(() => storage.getJson<string[]>(SEEN_KEY, [], isStringList))
  useEffect(() => {
    if (seen.length) storage.set(SEEN_KEY, JSON.stringify(seen))
  }, [seen])

  const fresh = runs.filter((r) => r.result === 'running' && r.pictures && !seen.includes(r.id))
  const markSeen = () => {
    setSeen([...fresh.map((r) => r.id), ...seen].slice(0, KEPT))
  }
  const [run, ...more] = fresh
  if (open && run) markSeen()
  if (open || !run) return null

  return (
    <div role="status" className="tests-notice status ok">
      <span className="dot" />
      <span>
        Tests are running: {[run.card, run.name].filter(Boolean).join(', ')}
        {more.length > 0 && ` (+${more.length})`}
      </span>
      <button
        type="button"
        onClick={() => {
          markSeen()
          onShow()
        }}
      >
        Show
      </button>
      <button type="button" aria-label="Dismiss" onClick={markSeen}>
        ×
      </button>
    </div>
  )
}
