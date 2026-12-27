import type { AgentDay, AgentRun, AgentTotal, TokenSums } from '../../api/types'
import { money, NOT_WHOLE, resetText } from '../../lib/fmt'
import type { Column } from './DataTable'
import { mean, short } from './statsText'

/** A column of counts: sorted by the number, written short. */
function count<R>(key: string, label: string, value: (r: R) => number | null, title?: string): Column<R> {
  return { key, label, num: true, value, show: (r) => short(value(r)), ...(title ? { title } : {}) }
}

function price<R extends { usd: number | null; usd_partial?: boolean }>(): Column<R> {
  return {
    key: 'usd',
    label: 'Price',
    title: 'Estimated API-equivalent dollars, not what a plan costs',
    num: true,
    value: (r) => r.usd,
    show: (r) => {
      if (r.usd == null) return ''
      return r.usd_partial ? <span title={NOT_WHOLE}>{money(r.usd, true)}</span> : money(r.usd)
    },
  }
}

function tokens<R extends TokenSums>(): Column<R>[] {
  return [
    count<R>('input', 'Input', (r) => r.input, 'Input tokens not read from the cache'),
    count<R>('output', 'Output', (r) => r.output, 'Output tokens'),
    count<R>('cache_write', 'Cache write', (r) => r.cache_write),
    count<R>('cache_read', 'Cache read', (r) => r.cache_read),
  ]
}

/** What a run is called: its tab name, else what it is and where it ran. */
export const runName = (r: AgentRun): string => r.name ?? (r.kind === 'subagent' ? 'subagent' : r.folder || r.id)

const time = (key: string, label: string, value: (r: AgentRun) => string | null, now: number): Column<AgentRun> => ({
  key,
  label,
  value,
  show: (r) => resetText(value(r), now),
})

export const runColumns = (now: number): Column<AgentRun>[] => [
  {
    key: 'warn',
    label: 'Mark',
    title: 'Three or more automatic compactions, or a thrashing stop: the task was too large or the limit too small',
    num: true,
    value: (r) => (r.warn ? 1 : 0),
    show: (r) => (r.warn ? <span aria-label="too many compactions">⚠</span> : ''),
  },
  { key: 'card', label: 'Card', value: (r) => r.card },
  { key: 'name', label: 'Agent', pinned: true, value: runName },
  { key: 'kind', label: 'Kind', value: (r) => r.kind },
  { key: 'state', label: 'State', value: (r) => r.state },
  count<AgentRun>('auto', 'Auto compactions', (r) => r.auto),
  count<AgentRun>('manual', 'By hand', (r) => r.manual, 'Compactions somebody asked for'),
  count<AgentRun>('thrash', 'Thrash stops', (r) => r.thrash, 'Stopped by “Autocompact is thrashing”'),
  count<AgentRun>(
    'before',
    'Before',
    (r) => mean(r.compactions.map((c) => c.before)),
    'Tokens before a compaction, average',
  ),
  count<AgentRun>(
    'after',
    'After',
    (r) => mean(r.compactions.map((c) => c.after)),
    'Tokens after a compaction, average',
  ),
  count<AgentRun>(
    'between',
    'Turns between',
    (r) => (r.compactions.length > 1 ? Math.min(...r.compactions.slice(1).map((c) => c.turns)) : null),
    'The fewest turns between two compactions',
  ),
  count<AgentRun>('ctx_start', 'Context at start', (r) => r.ctx_start),
  count<AgentRun>('ctx_max', 'Context highest', (r) => r.ctx_max),
  count<AgentRun>('turns', 'Turns', (r) => r.turns),
  count<AgentRun>('tool_calls', 'Tool calls', (r) => r.tool_calls),
  count<AgentRun>('failed', 'Failed', (r) => r.failed, 'Tool calls that ended in an error'),
  count<AgentRun>('refused', 'Refused', (r) => r.refused, 'Calls a rule, the automatic check or the user refused'),
  count<AgentRun>('biggest', 'Largest result', (r) => r.biggest, 'Characters in the largest tool result'),
  { key: 'model', label: 'Model', value: (r) => r.model, show: (r) => r.model?.replace(/^claude-/, '') ?? '' },
  { key: 'effort', label: 'Effort', value: (r) => r.effort },
  { key: 'account', label: 'Account', value: (r) => r.account },
  time('start', 'Start', (r) => r.start, now),
  time('end', 'End', (r) => r.end, now),
  time('last', 'Last activity', (r) => r.last, now),
  ...tokens<AgentRun>(),
  price<AgentRun>(),
]

export const totalColumns = (label: string): Column<AgentTotal>[] => [
  { key: 'key', label, pinned: true, value: (r) => r.key },
  count<AgentTotal>('runs', 'Runs', (r) => r.runs),
  count<AgentTotal>('warned', 'Marked', (r) => r.warned, 'Runs with three or more automatic compactions or thrashing'),
  count<AgentTotal>('auto', 'Auto compactions', (r) => r.auto),
  count<AgentTotal>('manual', 'By hand', (r) => r.manual),
  count<AgentTotal>('thrash', 'Thrash stops', (r) => r.thrash),
  count<AgentTotal>('turns', 'Turns', (r) => r.turns),
  count<AgentTotal>('tool_calls', 'Tool calls', (r) => r.tool_calls),
  count<AgentTotal>('failed', 'Failed', (r) => r.failed),
  count<AgentTotal>('refused', 'Refused', (r) => r.refused),
  ...tokens<AgentTotal>(),
  price<AgentTotal>(),
]

export const dayColumns: Column<AgentDay>[] = [
  { key: 'key', label: 'Day (UTC)', pinned: true, value: (r) => r.key },
  count<AgentDay>('runs', 'Runs', (r) => r.runs),
  count<AgentDay>('auto', 'Auto compactions', (r) => r.auto),
  count<AgentDay>('manual', 'By hand', (r) => r.manual),
  ...tokens<AgentDay>(),
  price<AgentDay>(),
]
