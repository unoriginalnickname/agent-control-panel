import { useState } from 'react'

/** The box under a list: type, then Enter adds it (kept when the add fails, cleared when it worked). */
export function AddBox({ part, onAdd }: { part: string; onAdd: (text: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const text = draft.trim()
        if (text) {
          void onAdd(text).then((ok) => {
            if (ok) setDraft('')
          })
        }
      }}
    >
      <input
        value={draft}
        placeholder="Add, then press Enter"
        title="End with #Topic to tag it"
        aria-label={`Add to ${part}`}
        onChange={(e) => {
          setDraft(e.target.value)
        }}
      />
    </form>
  )
}
