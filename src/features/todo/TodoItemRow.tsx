import type { TodoItem } from '../../api/types'
import { moveTargets } from './parts'

/** One to-do: tick box, text with its topic, and a Move menu. */
export function TodoItemRow({
  item,
  part,
  busy,
  onTick,
  onMove,
}: {
  item: TodoItem
  part: string
  busy: boolean
  onTick: () => void
  onMove: (to: string) => void
}) {
  return (
    <div className={'todo-item' + (item.done ? ' done' : '')}>
      <input
        type="checkbox"
        checked={item.done}
        disabled={busy}
        aria-label={(item.done ? 'Untick ' : 'Tick ') + item.text}
        onChange={onTick}
      />
      <span className="todo-text">
        {item.text}
        {item.topic && <span className="tag mut">{item.topic}</span>}
      </span>
      <select
        value=""
        aria-label="Move to another list"
        onChange={(e) => {
          if (e.target.value) onMove(e.target.value)
        }}
      >
        <option value="">Move</option>
        {moveTargets(part).map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </div>
  )
}
