import type { TodoItem } from '../../api/types'
import { Sheet } from '../../components/Sheet'

/** One to-do in full, at a width that is easy to read, over the lists (which stay as they are). */
export function ReadItem({ item, part, onClose }: { item: TodoItem; part: string; onClose: () => void }) {
  return (
    <Sheet labelledBy="todo-read-h" focusNear={`todo-${part}`} onClose={onClose}>
      <div className="todo-read-head">
        <h2 id="todo-read-h">{part}</h2>
        {item.topic && <span className="tag mut">{item.topic}</span>}
        <button type="button" className="btn small grow-r" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="todo-full">{item.text}</div>
    </Sheet>
  )
}
