import { useState } from 'react'
import { post } from '../../api/client'
import { errorText } from '../../lib/errors'
import type { TodoAction, TodoItem, TodoList } from '../../api/types'
import { Status } from '../../components/Status'
import { AddBox } from './AddBox'
import { canAdd, partCount, rowKeys } from './parts'
import { ReadItem } from './ReadItem'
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
  // the item being read is kept here, not in its row: the list may change under the reader
  const [reading, setReading] = useState<{ item: TodoItem; part: string } | null>(null)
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
        {(data?.parts ?? []).map((p) => {
          const keys = rowKeys(p.items)
          return (
            <section key={p.name} className="panel pad todo-part" aria-labelledby={`todo-${p.name}`}>
              <h2 id={`todo-${p.name}`} className="spread" tabIndex={-1}>
                {p.name}
                <span className="mono sub">{partCount(p)}</span>
              </h2>
              {p.items.map((item, i) => (
                <TodoItemRow
                  key={keys[i]}
                  item={item}
                  part={p.name}
                  busy={busy}
                  onTick={() => void act({ op: 'tick', part: p.name, index: i, text: item.text })}
                  onMove={(to) => void act({ op: 'move', part: p.name, index: i, text: item.text, to })}
                  onRead={() => {
                    setReading({ item, part: p.name })
                  }}
                />
              ))}
              {canAdd(p.name) && <AddBox part={p.name} onAdd={(text) => act({ op: 'add', part: p.name, text })} />}
            </section>
          )
        })}
        {!data && <section className="panel pad sub">Reading TODO.md…</section>}
      </div>
      {reading && (
        <ReadItem
          {...reading}
          onClose={() => {
            setReading(null)
          }}
        />
      )}
    </>
  )
}
