import { useState } from 'react'
import { oneLine } from './parts'

/**
 * The box under a list: type, then Enter adds it (kept when the add fails, cleared when it worked). It grows with its
 * text. A to-do is one line of TODO.md, so the lines of a pasted text are joined when it is added.
 */
export function AddBox({ part, onAdd }: { part: string; onAdd: (text: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const text = oneLine(draft)
        if (text) {
          void onAdd(text).then((ok) => {
            if (ok) setDraft('')
          })
        }
      }}
    >
      <textarea
        rows={1}
        enterKeyHint="done"
        value={draft}
        placeholder="Add, then press Enter"
        title="End with #Topic to tag it"
        aria-label={`Add to ${part}`}
        onChange={(e) => {
          setDraft(e.target.value)
        }}
        onKeyDown={(e) => {
          // Enter also picks a word in an input method (IME): that one must not add
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
          e.preventDefault()
          e.currentTarget.form?.requestSubmit()
        }}
      />
    </form>
  )
}
