import { useState } from 'react'
import type { Backlog, BoardStatus, HubState } from '../../api/types'
import { Status } from '../../components/Status'
import { useApi } from '../../hooks/useApi'
import { useStoredFlag } from '../../hooks/useStoredFlag'
import { storage } from '../../lib/storage'
import type { LinkHandlers } from '../plugins/usePluginLink'
import { BoardFrame } from './BoardFrame'
import { Stats } from './Stats'

const FOLD_KEY = 'hubStatsFolded'
const PICK_KEY = 'hubBoard'

export interface BacklogTabProps {
  shown: boolean
  data: Backlog | null
  state: HubState | null
  dark: boolean
  /** What a board's page may ask of the hub (open the Start sheet for its open card). */
  linkHandlers: LinkHandlers
}

/**
 * The Backlog tab: the board itself is Backlog.md's own web page in a frame (kept running by the server), so tasks
 * are read and acted on as in Backlog.md. Beside it, the hub's own numbers. The tab stays mounted once opened, so the
 * board keeps its place.
 */
export function BacklogTab({ shown, data, state, dark, linkHandlers }: BacklogTabProps) {
  const board = useApi<BoardStatus>('/api/board', 5000, shown)
  const boards = board.data ? [board.data, ...(board.data.more ?? [])] : []
  const [picked, setPicked] = useState(() => storage.get(PICK_KEY))
  const current = boards.find((b) => b.name === picked) ?? boards[0]
  const main = current === boards[0]
  // one frame per board that has been looked at, made when that board first answers and then left alone: through
  // a restart of the board the page keeps its place and reconnects by itself
  const [urls, setUrls] = useState<Record<string, string>>({})
  const name = current?.name ?? ''
  if (current?.running && urls[name] !== current.url) setUrls({ ...urls, [name]: current.url })
  const [folded, fold] = useStoredFlag(FOLD_KEY)
  function pick(next: string) {
    storage.set(PICK_KEY, next)
    setPicked(next)
  }

  return (
    <div className={'backlog-tab' + (!main ? ' wide' : folded ? ' folded' : '')} hidden={!shown}>
      {/* the numbers are the first board's: another board gets the whole width */}
      {shown && main && <Stats data={data} state={state} dark={dark} folded={folded} onFold={fold} />}
      <section className="bl-board" aria-label="Backlog.md board">
        {boards.length > 1 && (
          <div className="bl-pick" role="group" aria-label="Which board">
            {boards.map((b) => (
              <button
                key={b.name}
                type="button"
                aria-pressed={b === current}
                onClick={() => {
                  pick(b.name ?? '')
                }}
              >
                {b.name}
              </button>
            ))}
          </div>
        )}
        {current && !current.running && (
          <Status tone="warn" className="bl-board-off" role="status">
            <span>
              {current.error ?? (urls[name] ? 'The board stopped: starting it again…' : 'Starting the board…')}
            </span>
          </Status>
        )}
        {board.error && !board.data && (
          <Status tone="alarm" className="bl-board-off">
            <span>{board.error}</span>
          </Status>
        )}
        {Object.entries(urls).map(([key, url]) => (
          <BoardFrame
            key={key}
            title={key === (boards[0]?.name ?? '') ? 'Backlog.md' : `Backlog.md: ${key}`}
            url={url}
            hidden={key !== name}
            handlers={linkHandlers}
          />
        ))}
      </section>
    </div>
  )
}
