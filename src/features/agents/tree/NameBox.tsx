import { useState } from 'react'
import { useFocusOnMount } from '../../../hooks/useFocusOnMount'
import type { TermTab } from '../../plugins/messages'

/** The owner's own name for a tab: Enter (or leaving the box) keeps it, Esc cancels, empty = the automatic name. */
export function NameBox({ t, onDone }: { t: TermTab; onDone: (name: string | null) => void }) {
  const [v, setV] = useState(t.label || t.name)
  const ref = useFocusOnMount<HTMLInputElement>()
  const done = (keep: boolean) => {
    onDone(keep ? v.trim() : null)
  }
  return (
    <input
      ref={ref}
      className="at-rename"
      value={v}
      placeholder={t.title || t.run || t.name}
      aria-label={`Name for ${t.name}`}
      title="Enter = keep, Esc = cancel, empty = the automatic name"
      onFocus={(e) => {
        e.target.select()
      }}
      onChange={(e) => {
        setV(e.target.value)
      }}
      onBlur={() => {
        done(true)
      }}
      onClick={(e) => {
        e.stopPropagation()
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') done(true)
        else if (e.key === 'Escape') done(false)
      }}
    />
  )
}
