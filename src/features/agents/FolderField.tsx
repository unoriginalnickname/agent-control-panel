import { useId, useState } from 'react'
import type { PickFolderResult } from '../../api/types'
import { ChangeStatus } from '../../components/ChangeStatus'
import { Status } from '../../components/Status'
import { useChange } from '../../hooks/useChange'

/**
 * The Folder box with a Browse button: the hub opens the system's folder dialog (on top of every window) and the
 * chosen folder replaces the text; Cancel leaves it as it was. Typing still works.
 */
export function FolderField({
  value,
  placeholder,
  onChange,
  className = 'field folder',
}: {
  placeholder?: string
  value: string
  onChange: (folder: string) => void
  className?: string
}) {
  const id = useId()
  const pick = useChange(`folder ${id}`)
  const [open, setOpen] = useState(false) // another folder dialog is
  const browse = async () => {
    setOpen(false)
    const r = await pick.run<PickFolderResult>('/api/pick-folder', { start: value })
    if (!r?.ok) return
    if (r.answer.folder) onChange(r.answer.folder)
    else setOpen(Boolean(r.answer.busy))
  }
  return (
    <div className={className}>
      <label htmlFor={id}>Folder</label>
      <div className="folder-row">
        <input
          id={id}
          className="mono"
          value={value}
          placeholder={placeholder}
          spellCheck="false"
          onChange={(e) => {
            onChange(e.target.value)
          }}
        />
        <button
          type="button"
          className="btn ghost browse"
          disabled={pick.busy}
          onClick={() => void browse()}
          title="Choose the folder in a folder dialog"
        >
          {pick.busy ? 'Choosing…' : 'Browse…'}
        </button>
      </div>
      {open && <Status tone="alarm">A folder dialog is already open: look behind this window.</Status>}
      <ChangeStatus change={pick} waiting="The folder dialog is open: look behind this window." />
    </div>
  )
}
