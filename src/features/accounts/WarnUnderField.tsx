import { useState } from 'react'
import { parseWarnUnder } from './warnUnder'

/** The control for the warning setting. A usable number applies as it is typed; leaving the box puts that back. */
export function WarnUnderField({ value, onChange }: { value: number; onChange: (percent: number) => void }) {
  // what is in the box while it is being edited (it may be empty on the way to another number)
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <label className="warn-under" title="Warn when usage left is under this percentage">
      Warn under
      <input
        aria-label="Warn when usage left is under, in percent"
        type="number"
        min={0}
        max={100}
        step={1}
        value={draft ?? String(value)}
        onChange={(e) => {
          setDraft(e.target.value)
          const percent = parseWarnUnder(e.target.value)
          if (percent !== null) onChange(percent)
        }}
        onBlur={() => {
          setDraft(null)
        }}
      />
      %
    </label>
  )
}
