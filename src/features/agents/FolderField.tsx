import { useId, useState } from 'react'
import { post } from '../../api/client'
import { errorText } from '../../lib/errors'
import type { PickFolderResult } from '../../api/types'
import { Status } from '../../components/Status'

/**
 * The Folder box with a Browse button: the hub opens the system's folder dialog (on top of every window) and the
 * chosen folder replaces the text; Cancel leaves it as it was. Typing still works.
 */
export function FolderField({
  value,
  onChange,
  className = 'field folder',
}: {
  value: string
  onChange: (folder: string) => void
  className?: string
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const id = useId()
  const browse = async () => {
    setBusy(true)
    setErr(null)
    try {
      const r = await post<PickFolderResult>('/api/pick-folder', { start: value })
      if (r.folder) onChange(r.folder)
      else if (r.busy) setErr('A folder dialog is already open: look behind this window.')
    } catch (e) {
      setErr(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={className}>
      <label htmlFor={id}>Folder</label>
      <div className="folder-row">
        <input
          id={id}
          className="mono"
          value={value}
          spellCheck="false"
          onChange={(e) => {
            onChange(e.target.value)
          }}
        />
        <button
          type="button"
          className="btn ghost browse"
          disabled={busy}
          onClick={() => void browse()}
          title="Choose the folder in a folder dialog"
        >
          {busy ? 'Choosing…' : 'Browse…'}
        </button>
      </div>
      {err && <Status tone="alarm">{err}</Status>}
    </div>
  )
}
