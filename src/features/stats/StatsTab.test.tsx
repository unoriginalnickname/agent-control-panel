import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeServer } from '../../../test/api'
import { demoStats } from '../../demo/data/stats'
import { runName } from './columns'
import { short, sortRows } from './statsText'
import { StatsTab } from './StatsTab'

const NOW = new Date('2026-03-14T12:00:00Z').getTime()
const week = demoStats(NOW, 7)

async function setup(answer: unknown = week) {
  const server = fakeServer({ 'GET /api/agent-stats': answer })
  render(<StatsTab shown />)
  const user = userEvent.setup()
  const table = await screen.findByRole('table', { name: 'Agent runs' })
  return { server, user, table }
}

/** One column of a table, top to bottom, as it is written. */
function column(table: HTMLElement, label: RegExp): string[] {
  const heads = within(table).getAllByRole('columnheader')
  const at = heads.findIndex((h) => label.test(h.textContent))
  if (at < 0) throw new Error(`no column ${label}`)
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[at]?.textContent ?? '')
}

describe('StatsTab', () => {
  it('lists every run with its compactions and marks the ones with three or more', async () => {
    const { table } = await setup()
    expect(column(table, /^Agent/)).toHaveLength(week.runs?.length ?? 0)
    const rows = within(table).getAllByRole('row').slice(1)
    const marked = rows.filter((r) => r.className === 'marked')
    expect(marked.map((r) => within(r).getByText(/TASK-\d+ [A-Z]/).textContent)).toEqual([
      'TASK-9 SYNC REWRITE',
      'TASK-14 IMPORT',
    ])
  })

  it('sorts by any column: numbers highest first, a second click turns it round', async () => {
    const { user, table } = await setup()
    const head = () => within(table).getByRole('button', { name: /^Auto compactions/ })
    await user.click(head())
    expect(column(table, /^Auto compactions/)).toEqual(['6', '3', '1', '0', '0', '0'])
    await user.click(head())
    expect(column(table, /^Auto compactions/)).toEqual(['0', '0', '0', '1', '3', '6'])
    await user.click(within(table).getByRole('button', { name: /^Agent/ }))
    expect(column(table, /^Agent/)[0]).toBe('TASK-7 LABELS')
    for (const button of within(table)
      .getAllByRole('button')
      .filter((b) => b.closest('thead'))) {
      await user.click(button)
      expect(button.closest('th')).toHaveAttribute('aria-sort')
    }
  })

  it('opens a run to each compaction, its tools and largest results', async () => {
    const { user } = await setup()
    await user.click(screen.getByRole('button', { name: 'Details of TASK-9 SYNC REWRITE' }))
    expect(screen.getAllByText(/automatic: 1\d\dk → \d\dk/)).toHaveLength(6)
    expect(screen.getByText('Bash: 43')).toBeInTheDocument()
  })

  it('shows only the marked runs, the totals, and asks again for another number of days', async () => {
    const { server, user, table } = await setup((_: unknown, url: string) =>
      demoStats(NOW, Number(url.split('days=')[1])),
    )
    await user.click(screen.getByRole('checkbox', { name: 'Marked only' }))
    expect(column(table, /^Agent/)).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Per card' }))
    const cards = screen.getByRole('table', { name: 'Totals per card' })
    expect(column(cards, /^Card/)[0]).toBe('TASK-9')
    await user.click(screen.getByRole('button', { name: 'Per model' }))
    expect(screen.getByRole('table', { name: 'Totals per model' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Per day' }))
    expect(column(screen.getByRole('table', { name: 'Totals per day' }), /^Day/)).toHaveLength(7)
    await user.click(screen.getByRole('button', { name: '30 days' }))
    expect(await screen.findByRole('table', { name: 'Totals per day' })).toBeInTheDocument()
    expect(server.fetch.mock.calls.map((c) => String(c[0]))).toContain('/api/agent-stats?days=30')
  })

  it('marks a total that holds a run without a price', async () => {
    const [total] = week.by_card ?? []
    if (!total) throw new Error('the demo has no card total')
    const { user } = await setup({ ...week, by_card: [{ ...total, usd: 2.4, usd_partial: true, failed: null }] })
    await user.click(screen.getByRole('button', { name: 'Per card' }))
    const cards = screen.getByRole('table', { name: 'Totals per card' })
    expect(column(cards, /^Price/)).toEqual(['$2.40+'])
    expect(column(cards, /^Failed/)).toEqual([''])
    expect(within(cards).getByText('$2.40+')).toHaveAttribute('title', expect.stringContaining('Not the whole'))
  })

  it('keeps two runs with one id apart, however the table is sorted', async () => {
    const [one] = week.runs ?? []
    if (!one) throw new Error('the demo has no run')
    const twin = { ...one, id: 'agent-1', name: null }
    const pair = [
      { ...twin, key: 'first', auto: 0 },
      { ...twin, key: 'second', auto: 5 },
    ]
    const { user, table } = await setup({ ...week, runs: [...(week.runs ?? []), ...pair] })
    const count = (week.runs?.length ?? 0) + 2
    for (let i = 0; i < 6; i++) {
      await user.click(within(table).getByRole('button', { name: /^Auto compactions/ }))
    }
    expect(column(table, /^Agent/)).toHaveLength(count)
    const [first] = within(table).getAllByRole('button', { name: `Details of ${runName(twin)}` })
    if (!first) throw new Error('no button to open the run')
    await user.click(first)
    expect(within(table).getAllByRole('button', { expanded: true })).toHaveLength(1)
  })

  it('says it is still reading before the first scan is done', async () => {
    fakeServer({ 'GET /api/agent-stats': { scanning: true } })
    render(<StatsTab shown />)
    expect(await screen.findByText('Reading the transcripts…')).toBeInTheDocument()
  })
})

describe('statsText', () => {
  it('writes large counts short', () => {
    expect([short(950), short(149_400), short(999_600), short(2_340_000), short(null)]).toEqual([
      '950',
      '149k',
      '1.0M',
      '2.3M',
      '',
    ])
  })

  it('puts a row with no value last in both directions', () => {
    const value = (v: number | null) => v
    expect(sortRows([null, 2, 5], value, true)).toEqual([5, 2, null])
    expect(sortRows([null, 5, 2], value, false)).toEqual([2, 5, null])
  })
})
