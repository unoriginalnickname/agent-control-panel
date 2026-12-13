import { useState } from 'react'
import { post } from '../../api/client'
import { errorText } from '../../lib/errors'
import type { TodoAction, TodoList } from '../../api/types'
import { Status } from '../../components/Status'
import { AddBox } from './AddBox'
import { canAdd, partCount } from './parts'
import { TodoItemRow } from './TodoItemRow'

export interface TodoTabProps {
  data: TodoList | null
  /** The new list the server answered a change with. */
  onChange: (d: TodoList) => void
  reload: () => unknown
}

/**
 * The To-do tab: TODO.md through POST /api/todo, which writes the file and answers with the new list. A tick or a
 * move sends the item's text too, so a page that is out of date never changes the wrong line.
 */
export function TodoTab({ data, onChange, reload }: TodoTabProps) {
  const [err, setErr] = useState<string | null>(null)
  // one change at a time: a fast double click sent two ticks (= no tick)
  const [busy, setBusy] = useState(false)
  const act = async (body: TodoAction): Promise<boolean> => {
    if (busy) return false
    setBusy(true)
    try {
      onChange(await post<TodoList>('/api/todo', body))
      setErr(null)
      return true
    } catch (e) {
      setErr(errorText(e))
      void reload()
      return false
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      {err && <Status tone="alarm">{err}</Status>}
      <div className="todo-grid">
        {(data?.parts ?? []).map((p) => (
          <section key={p.name} className="panel pad todo-part" aria-labelledby={`todo-${p.name}`}>
            <h2 id={`todo-${p.name}`} className="spread">
              {p.name}
              <span className="mono sub">{partCount(p)}</span>
            </h2>
            {p.items.map((item, i) => (
              <TodoItemRow
                key={`${i}:${item.text}`}
                item={item}
                part={p.name}
                busy={busy}
                onTick={() => void act({ op: 'tick', part: p.name, index: i, text: item.text })}
                onMove={(to) => void act({ op: 'move', part: p.name, index: i, text: item.text, to })}
              />
            ))}
            {canAdd(p.name) && <AddBox part={p.name} onAdd={(text) => act({ op: 'add', part: p.name, text })} />}
          </section>
        ))}
        {!data && <section className="panel pad sub">Reading TODO.md…</section>}
      </div>
    </>
  )
}
