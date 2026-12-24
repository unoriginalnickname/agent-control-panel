import type { ChangeState } from '../hooks/useChange'
import { Status } from './Status'

/** What there is to say about a change: that the server has not said yet what became of it, or why it was not done. */
export function ChangeStatus({
  change,
  waiting = 'Not known yet: the server is slow to answer. This page keeps asking.',
}: {
  change: ChangeState
  waiting?: string
}) {
  if (change.waiting) {
    return (
      <Status tone="warn" role="status">
        {waiting}
      </Status>
    )
  }
  return change.problem ? <Status tone="alarm">{change.problem}</Status> : null
}
