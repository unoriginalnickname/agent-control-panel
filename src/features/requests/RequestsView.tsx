import { Fragment, useState } from 'react'
import type { AgentRequest, RequestChange, RequestsAnswer } from '../../api/types'
import { ChangeStatus } from '../../components/ChangeStatus'
import { useApi } from '../../hooks/useApi'
import { useChange } from '../../hooks/useChange'
import { resetText } from '../../lib/fmt'
import { DataTable, type Column } from '../stats/DataTable'
import { RequestDetail } from './RequestDetail'
import { SkippedLines } from './SkippedLines'
import { askedBy, stateText } from './requestText'
import './requests.css'

const columns = (now: number, answered: boolean): Column<AgentRequest>[] => [
  { key: 'count', label: 'Asked', title: 'How many asked for the same', num: true, value: (r) => r.count },
  {
    key: 'text',
    label: 'Request',
    value: (r) => r.text,
    show: (r) => <div className="request-text">{r.text}</div>,
  },
  {
    key: 'by',
    label: 'Asked by',
    title: 'The cards they worked on',
    value: (r) => askedBy(r).join(', '),
    show: (r) => (
      <div className="request-by">
        {askedBy(r).map((who, i) => (
          <Fragment key={who}>
            {i > 0 && ', '}
            <span>{who}</span>
          </Fragment>
        ))}
      </div>
    ),
  },
  { key: 'last', label: 'Last asked', value: (r) => r.last, show: (r) => resetText(r.last, now) },
  // the open ones are all new: a state says something only beside answered ones
  ...(answered ? [{ key: 'state', label: 'State', value: stateText }] : []),
]

/** What agents asked for, most asked first. A row opens to who asked, in their words, and to the answer. */
export function RequestsView({ shown, now }: { shown: boolean; now: number }) {
  const [answered, setAnswered] = useState(false)
  const change = useChange('requests')
  const { data, error, reload, set } = useApi<RequestsAnswer>('/api/requests', 60000, shown)
  const all = data?.requests ?? []
  const open = all.filter((r) => r.state === 'new')
  const problem = error ?? data?.error

  const answer = async (body: RequestChange) => {
    const r = await change.run<RequestsAnswer>('/api/requests', body)
    if (r?.ok) set(r.answer)
    else if (r) void reload()
  }

  return (
    <>
      {problem && <div className="sub">Not all is read: {problem}</div>}
      <ChangeStatus change={change} />
      {!data?.requests ? (
        !problem && <div className="sub">Reading the requests…</div>
      ) : (
        <>
          <div className="stats-sum requests-sum">
            <span>
              <b>{open.length}</b> open · <b>{all.length - open.length}</b> answered
            </span>
            <label>
              <input
                type="checkbox"
                checked={answered}
                onChange={(e) => {
                  setAnswered(e.target.checked)
                }}
              />{' '}
              Show answered
            </label>
          </div>
          <div className="sub">What agents said they would have wanted, from their card notes and reports.</div>
          <DataTable
            label="Requests"
            rows={answered ? all : open}
            columns={columns(now, answered)}
            rowKey={(r) => r.id}
            initial={{ key: 'count', down: true }}
            detail={(r) => (
              <RequestDetail request={r} all={all} now={now} busy={change.busy} onChange={(c) => void answer(c)} />
            )}
            detailName={(r) => r.text}
          />
          {!answered && open.length === 0 && <div className="sub">No open requests.</div>}
          <SkippedLines lines={data.skipped ?? []} now={now} />
        </>
      )}
    </>
  )
}
