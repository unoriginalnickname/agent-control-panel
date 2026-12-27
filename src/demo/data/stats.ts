import type { AgentDay, AgentRun, AgentStats, AgentTotal, Compaction } from '../../api/types'
import { MINUTE } from '../clock'

/** The demo's agent runs: invented numbers, the same shape the server counts from its transcripts. */

const iso = (ms: number): string => new Date(ms).toISOString()

interface Seed {
  name: string
  card: string
  kind: string
  account: string
  model: string
  effort: string
  state: string
  /** Minutes ago it started, and how long it ran. */
  ago: number
  ran: number
  auto: number
  manual?: number
  thrash?: number
  turns: number
  usd: number
}

const SEEDS: Seed[] = [
  {
    name: 'TASK-12 PANTRY SEARCH',
    card: 'TASK-12',
    kind: 'work',
    account: 'nova',
    model: 'claude-sonnet-5-5',
    effort: 'medium',
    state: 'active',
    ago: 44,
    ran: 42,
    auto: 0,
    turns: 38,
    usd: 1.4,
  },
  {
    name: 'TASK-9 SYNC REWRITE',
    card: 'TASK-9',
    kind: 'work',
    account: 'tide',
    model: 'claude-opus-5-5',
    effort: 'high',
    state: 'stopped: thrashing',
    ago: 310,
    ran: 96,
    auto: 6,
    thrash: 1,
    turns: 71,
    usd: 9.8,
  },
  {
    name: 'TASK-9 REVIEW',
    card: 'TASK-9',
    kind: 'review',
    account: 'ember',
    model: 'claude-sonnet-5-5',
    effort: 'high',
    state: 'finished',
    ago: 190,
    ran: 14,
    auto: 0,
    turns: 22,
    usd: 0.9,
  },
  {
    name: 'TASK-14 IMPORT',
    card: 'TASK-14',
    kind: 'work',
    account: 'nova',
    model: 'claude-sonnet-5-5',
    effort: 'medium',
    state: 'handed over',
    ago: 1600,
    ran: 130,
    auto: 3,
    manual: 1,
    turns: 115,
    usd: 6.2,
  },
  {
    name: 'TASK-14 IMPORT FIX',
    card: 'TASK-14',
    kind: 'fix',
    account: 'tide',
    model: 'claude-sonnet-5-5',
    effort: 'medium',
    state: 'finished',
    ago: 1500,
    ran: 25,
    auto: 1,
    turns: 31,
    usd: 1.1,
  },
  {
    name: 'TASK-7 LABELS',
    card: 'TASK-7',
    kind: 'work',
    account: 'ember',
    model: 'claude-haiku-5-5',
    effort: 'low',
    state: 'finished',
    ago: 4400,
    ran: 18,
    auto: 0,
    turns: 19,
    usd: 0.1,
  },
]

function run(s: Seed, i: number, now: number): AgentRun {
  const start = now - s.ago * MINUTE
  const last = start + s.ran * MINUTE
  const compactions: Compaction[] = Array.from({ length: s.auto + (s.manual ?? 0) }, (_, k) => ({
    at: iso(start + ((k + 1) * s.ran * MINUTE) / (s.auto + (s.manual ?? 0) + 1)),
    trigger: k < s.auto ? ('auto' as const) : ('manual' as const),
    before: 152_000 + k * 900,
    after: 31_000 + k * 1_700,
    turns: k ? Math.max(3, 14 - k * 2) : 24,
  }))
  const tools = { Read: Math.round(s.turns * 0.5), Bash: Math.round(s.turns * 0.6), Edit: Math.round(s.turns * 0.3) }
  return {
    key: `demo-${i + 1}`,
    id: `demo-${i + 1}`,
    name: s.name,
    folder: 'pantry',
    card: s.card,
    kind: s.kind,
    account: s.account,
    model: s.model,
    effort: s.effort,
    start: iso(start),
    end: s.state === 'active' ? null : iso(last),
    last: iso(last),
    state: s.state,
    auto: s.auto,
    manual: s.manual ?? 0,
    compactions,
    thrash: s.thrash ?? 0,
    warn: s.auto >= 3 || (s.thrash ?? 0) > 0,
    ctx_start: 24_000 + i * 1_300,
    ctx_max: compactions.length ? 158_000 : 52_000 + s.turns * 600,
    input: s.turns * 900,
    output: s.turns * 700,
    cache_write: s.turns * 3_100,
    cache_read: s.turns * 61_000,
    usd: s.usd,
    turns: s.turns,
    tool_calls: tools.Read + tools.Bash + tools.Edit,
    tools,
    failed: Math.round(s.turns / 20),
    refused: s.auto > 2 ? 2 : 0,
    biggest: 12_000 + s.turns * 260,
    big: [{ chars: 12_000 + s.turns * 260, tool: 'Read' }],
  }
}

const SUMS = [
  'auto',
  'manual',
  'thrash',
  'turns',
  'tool_calls',
  'failed',
  'refused',
  'input',
  'output',
  'cache_write',
  'cache_read',
] as const

function totals(runs: readonly AgentRun[], key: (r: AgentRun) => string): AgentTotal[] {
  const out = new Map<string, AgentTotal>()
  for (const r of runs) {
    let t = out.get(key(r))
    if (!t) {
      t = {
        key: key(r),
        runs: 0,
        warned: 0,
        auto: 0,
        manual: 0,
        thrash: 0,
        turns: 0,
        tool_calls: 0,
        failed: 0,
        refused: 0,
        input: 0,
        output: 0,
        cache_write: 0,
        cache_read: 0,
        usd: 0,
      }
      out.set(t.key, t)
    }
    t.runs += 1
    t.warned += r.warn ? 1 : 0
    for (const k of SUMS) t[k] += r[k]
    t.usd = t.usd == null || r.usd == null ? null : t.usd + r.usd
  }
  return [...out.values()]
}

function byDay(runs: readonly AgentRun[], days: number, now: number): AgentDay[] {
  return Array.from({ length: days }, (_, back) => {
    const key = iso(now - back * 24 * 60 * MINUTE).slice(0, 10)
    const that = runs.filter((r) => r.start?.slice(0, 10) === key)
    const sum = (pick: (r: AgentRun) => number) => that.reduce((a, r) => a + pick(r), 0)
    return {
      key,
      runs: that.length,
      auto: sum((r) => r.auto),
      manual: sum((r) => r.manual),
      input: sum((r) => r.input),
      output: sum((r) => r.output),
      cache_write: sum((r) => r.cache_write),
      cache_read: sum((r) => r.cache_read),
      usd: sum((r) => r.usd ?? 0),
    }
  })
}

export function demoStats(now: number, days: number): AgentStats {
  const runs = SEEDS.map((s, i) => run(s, i, now)).filter(
    (r) => Date.parse(r.last ?? '') > now - days * 24 * 60 * MINUTE,
  )
  return {
    days,
    runs: [...runs].sort((a, b) => (b.last ?? '').localeCompare(a.last ?? '')),
    by_card: totals(runs, (r) => r.card ?? '(no card)'),
    by_model: totals(runs, (r) => r.model ?? '(unknown)'),
    by_day: byDay(runs, days, now),
  }
}
