import type { TodoItem } from '../../api/types'
import { moveTargets } from './parts'
import { useCut } from './useCut'

/** One to-do: tick box, the first lines of its text with its topic (Read all when there is more), and a Move menu. */
export function TodoItemRow({
  item,
  part,
  busy,
  onTick,
  onMove,
  onRead,
}: {
  item: TodoItem
  part: string
  busy: boolean
  onTick: () => void
  onMove: (to: string) => void
  onRead: () => void
}) {
  const { ref, cut } = useCut<HTMLDivElement>()
  return (
    <div className={'todo-item' + (item.done ? ' done' : '')}>
      <input
        type="checkbox"
        checked={item.done}
        disabled={busy}
        aria-label={(item.done ? 'Untick ' : 'Tick ') + item.text}
        onChange={onTick}
      />
      <div className="todo-body">
        <div className="todo-text" ref={ref}>
          {item.text}
          {item.topic && <span className="tag mut">{item.topic}</span>}
        </div>
        {cut && (
          <>
            <button
              type="button"
              className="todo-more"
              aria-label={`Read all: ${item.text.slice(0, 60)}`}
              onClick={onRead}
            >
              Read all
            </button>
            {/* the topic ends the text, so it was cut off with it */}
            {item.topic && (
              <span className="tag mut" aria-hidden="true">
                {item.topic}
              </span>
            )}
          </>
        )}
      </div>
      <select
        value=""
        aria-label="Move to another list"
        title="Move to another list"
        onChange={(e) => {
          if (e.target.value) onMove(e.target.value)
        }}
      >
        <option value="" hidden>
          ⋯
        </option>
        <optgroup label="Move to">
          {moveTargets(part).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </optgroup>
      </select>
    </div>
  )
}
