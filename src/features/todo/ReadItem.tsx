import type { TodoItem } from '../../api/types'
import { useKey } from '../../hooks/useKey'
import { useRestoreFocus } from '../../hooks/useRestoreFocus'

/** One to-do in full, at a width that is easy to read, over the lists (which stay as they are). */
export function ReadItem({ item, part, onClose }: { item: TodoItem; part: string; onClose: () => void }) {
  const box = useRestoreFocus<HTMLDivElement>()
  useKey('Escape', onClose)
  return (
    <div
      className="sheet-back"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="todo-read-h" tabIndex={-1} ref={box}>
        <div className="todo-read-head">
          <h2 id="todo-read-h">{part}</h2>
          {item.topic && <span className="tag mut">{item.topic}</span>}
          <button type="button" className="btn small grow-r" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="todo-full">{item.text}</div>
      </div>
    </div>
  )
}
