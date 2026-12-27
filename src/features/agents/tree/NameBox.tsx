import { useState } from 'react'
import { useFocusOnMount } from '../../../hooks/useFocusOnMount'
import type { TermTab } from '../../plugins/messages'

/** The owner's own name for a tab: Enter (or leaving the box) keeps it, Esc cancels, empty = the automatic name. */
export function NameBox({ tab, onDone }: { tab: TermTab; onDone: (name: string | null) => void }) {
  const [was] = useState(tab.label || tab.name)
  const [name, setName] = useState(was)
  const ref = useFocusOnMount<HTMLInputElement>()
  const done = (keep: boolean) => {
    // left as it was: nothing was typed, so an automatic name never becomes the owner's own
    onDone(keep && name !== was ? name.trim() : null)
  }
  return (
    <input
      ref={ref}
      className="at-rename"
      value={name}
      placeholder={tab.title || tab.run || tab.name}
      aria-label={`Name for ${tab.name}`}
      title="Enter = keep, Esc = cancel, empty = the automatic name"
      onFocus={(e) => {
        e.target.select()
      }}
      onChange={(e) => {
        setName(e.target.value)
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
