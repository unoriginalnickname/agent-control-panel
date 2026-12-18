import { Fragment, useState, type ReactNode } from 'react'
import { sortRows, type SortValue } from './statsText'

export interface Column<R> {
  key: string
  label: string
  /** What the column means, shown on the header. */
  title?: string
  /** A number: right aligned, and the first click puts the highest on top. */
  num?: boolean
  /** The column that stays in sight while the table scrolls sideways. */
  pinned?: boolean
  value: (r: R) => SortValue
  show?: (r: R) => ReactNode
}

export interface Sort {
  key: string
  down: boolean
}

/** Only so many rows are drawn at first (a month of runs is thousands). */
const PAGE = 200

interface Props<R> {
  label: string
  rows: readonly R[]
  columns: readonly Column<R>[]
  rowKey: (r: R) => string
  initial: Sort
  marked?: (r: R) => boolean
  /** A row that can be opened: what it shows then. */
  detail?: (r: R) => ReactNode
  /** What the button that opens a row calls it. */
  detailName?: (r: R) => string
}

/** A table that sorts by any of its columns. */
export function DataTable<R>({ label, rows, columns, rowKey, initial, marked, detail, detailName }: Props<R>) {
  const [sort, setSort] = useState<Sort>(initial)
  const [open, setOpen] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const by = columns.find((c) => c.key === sort.key)
  const sorted = by ? sortRows(rows, by.value, sort.down) : [...rows]
  const shown = all ? sorted : sorted.slice(0, PAGE)
  const cls = (c: Column<R>) => [c.num && 'num', c.pinned && 'pinned'].filter(Boolean).join(' ') || undefined
  const click = (c: Column<R>) => {
    setSort((s) => ({ key: c.key, down: s.key === c.key ? !s.down : Boolean(c.num) }))
  }
  return (
    <div className="stats-scroll">
      <table className="stats-table" aria-label={label}>
        <thead>
          <tr>
            {detail && <th />}
            {columns.map((c) => (
              <th
                key={c.key}
                className={cls(c)}
                title={c.title}
                aria-sort={sort.key === c.key ? (sort.down ? 'descending' : 'ascending') : undefined}
              >
                <button
                  type="button"
                  onClick={() => {
                    click(c)
                  }}
                >
                  {c.label}
                  {sort.key === c.key ? (sort.down ? ' ▼' : ' ▲') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const key = rowKey(r)
            const isOpen = open === key
            return (
              <Fragment key={key}>
                <tr className={marked?.(r) ? 'marked' : undefined}>
                  {detail && (
                    <td>
                      <button
                        type="button"
                        className="more"
                        aria-expanded={isOpen}
                        aria-label={`Details of ${detailName?.(r) ?? key}`}
                        onClick={() => {
                          setOpen(isOpen ? null : key)
                        }}
                      >
                        {isOpen ? '−' : '+'}
                      </button>
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={cls(c)}>
                      {c.show ? c.show(r) : c.value(r)}
                    </td>
                  ))}
                </tr>
                {detail && isOpen && (
                  <tr className="detail">
                    <td colSpan={columns.length + 1}>{detail(r)}</td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
      {sorted.length > shown.length && (
        <button
          type="button"
          className="all"
          onClick={() => {
            setAll(true)
          }}
        >
          Show all {sorted.length} rows
        </button>
      )}
    </div>
  )
}
