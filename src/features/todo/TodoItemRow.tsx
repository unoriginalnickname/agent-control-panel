import type { TodoItem } from '../../api/types'
import { moveTargets } from './parts'

/** One to-do: tick box, text with its topic, and a Move menu. */
export function TodoItemRow({
  it,
  part,
  busy,
  onTick,
  onMove,
}: {
  it: TodoItem
  part: string
  busy: boolean
  onTick: () => void
  onMove: (to: string) => void
}) {
  return (
    <div className={'todo-item' + (it.done ? ' done' : '')}>
      <input
        type="checkbox"
        checked={it.done}
        disabled={busy}
        aria-label={(it.done ? 'Untick ' : 'Tick ') + it.text}
        onChange={onTick}
      />
      <span className="todo-text">
        {it.text}
        {it.topic && <span className="tag mut">{it.topic}</span>}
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
