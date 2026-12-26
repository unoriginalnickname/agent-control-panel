import { useState } from 'react'
import { useApi } from '../../hooks/useApi'
import { Status } from '../../components/Status'

interface Catalog {
  program: string
  models: { id: string; efforts: string[]; default_effort?: string }[]
  error?: string
}

/** Both start forms use the same catalog. Ignore the previous program's reply while switching. */
export function useProgram(programs?: string[]) {
  const [selection, select] = useState({ program: 'claude', model: '', effort: '' })
  const enabled = programs?.includes('codex')
  const program = enabled ? selection.program : 'claude'
  const codex = program === 'codex'
  const { data, error } = useApi<Catalog>(enabled ? '/api/models?program=' + program : null, 0)
  const rows = data?.program === program ? data.models : []
  const current = rows.find((row) => row.id === selection.model) ?? (codex ? rows[0] : undefined)
  const efforts = current?.efforts ?? rows[0]?.efforts ?? []
  const model = current?.id ?? ''
  const effort = efforts.includes(selection.effort) ? selection.effort : (current?.default_effort ?? '')
  const problem = error ?? (data?.program === program ? data.error : null)
  const ready = !codex || Boolean(!problem && model && effort && efforts.includes(effort))
  const fields = codex ? { program, model, effort } : { model: model || undefined, effort: effort || undefined }
  const controls = enabled && (
    <>
      <div className="program-fields">
        <label className="field">
          Program
          <select
            value={program}
            onChange={(e) => {
              select({ program: e.target.value, model: '', effort: '' })
            }}
          >
            <option value="claude">Claude</option>
            <option value="codex">Codex</option>
          </select>
        </label>
        <label className="field">
          Model
          <select
            value={model}
            disabled={!rows.length}
            onChange={(e) => {
              select({ program, model: e.target.value, effort: '' })
            }}
          >
            {!codex && <option value="">From profile</option>}
            {rows.map((row) => (
              <option key={row.id}>{row.id}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Effort
          <select
            value={effort}
            disabled={!efforts.length}
            onChange={(e) => {
              select({ program, model, effort: e.target.value })
            }}
          >
            {!codex && <option value="">From profile</option>}
            {efforts.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      {problem ? (
        <Status tone="alarm">{problem}</Status>
      ) : (
        codex &&
        !ready && (
          <div className="sub">{data?.program === program ? 'No model and effort available.' : 'Reading models…'}</div>
        )
      )}
    </>
  )
  return { codex, ready, fields, controls }
}
