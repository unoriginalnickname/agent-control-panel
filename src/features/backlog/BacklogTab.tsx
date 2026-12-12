import { useState } from 'react'
import type { Backlog, BoardStatus, Costs, HubState } from '../../api/types'
import { Status } from '../../components/Status'
import { useApi } from '../../hooks/useApi'
import { useStoredFlag } from '../../hooks/useStoredFlag'
import { Stats } from './Stats'

const FOLD_KEY = 'hubStatsFolded'

export interface BacklogTabProps {
  show: boolean
  data: Backlog | null
  state: HubState | null
  dark: boolean
  costs: Costs | null
}

/**
 * The Backlog tab: the board itself is Backlog.md's own web page in a frame (kept running by the server), so tasks
 * are read and acted on as in Backlog.md. Beside it, the hub's own numbers. The tab stays mounted once opened, so the
 * board keeps its place.
 */
export function BacklogTab({ show, data, state, dark, costs }: BacklogTabProps) {
  const board = useApi<BoardStatus>('/api/board', 5000, show)
  // the frame is made when the board first answers and then left alone: through a restart of the board the page
  // keeps its place and reconnects by itself
  const [url, setUrl] = useState<string | null>(null)
  const live = board.data?.running ? board.data.url : null
  if (live && live !== url) setUrl(live)
  const [folded, fold] = useStoredFlag(FOLD_KEY)

  return (
    <div className={'backlog-tab' + (folded ? ' folded' : '')} hidden={!show}>
      {show && <Stats data={data} state={state} dark={dark} costs={costs} folded={folded} onFold={fold} />}
      <section className="bl-board" aria-label="Backlog.md board">
        {board.data && !board.data.running && (
          <Status tone="warn" className="bl-board-off" role="status">
            <span>{board.data.error ?? (url ? 'The board stopped: starting it again…' : 'Starting the board…')}</span>
          </Status>
        )}
        {board.error && !board.data && (
          <Status tone="alarm" className="bl-board-off">
            <span>{board.error}</span>
          </Status>
        )}
        {url && (
          <iframe title="Backlog.md" src={url} className="plugin-frame" allow="clipboard-read; clipboard-write" />
        )}
      </section>
    </div>
  )
}
