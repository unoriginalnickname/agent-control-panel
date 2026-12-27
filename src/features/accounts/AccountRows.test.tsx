import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { accounts, renderWithAccounts } from '../../../test/accounts'
import { fakeServer } from '../../../test/api'
import { look } from '../../../test/fixtures'
import { AccountRows } from './AccountRows'

const looks = [
  look({ advice: 'Use it up before Friday', adviceTone: 'warn' }),
  look({
    id: 'a2',
    name: 'Borealis',
    hold: { kind: 'login', word: 'Log in' },
    bad: true,
    status: 'expired',
    five: 4,
    week: null,
  }),
]
const costs = { note: 'API-equivalent', accounts: { a1: { usd_today: 1.5, usd_week: 120, usd_all: 900 } } }

function setup() {
  const onNotice = vi.fn()
  const onReload = vi.fn(() => Promise.resolve())
  renderWithAccounts(<AccountRows onNotice={onNotice} />, accounts({ looks, costs, reload: onReload }))
  return { onNotice, onReload, user: userEvent.setup() }
}

const row = (name: string) => {
  const el = screen.getByText(name).closest('.arow')
  if (!(el instanceof HTMLElement)) throw new Error(`no row for ${name}`)
  return within(el)
}

describe('AccountRows', () => {
  it('shows only the weekly limit of a plan that has no other', () => {
    renderWithAccounts(
      <AccountRows onNotice={vi.fn()} />,
      accounts({ looks: [look({ name: 'Weekly', program: 'codex', readOnly: true, five: 'none', week: 100 })] }),
    )
    expect(row('Weekly').getByText('Week left')).toBeInTheDocument()
    expect(row('Weekly').queryByText('5 hours left')).toBeNull()
  })

  it('orders both programs by recommendation, state and the tighter window', () => {
    const { container } = renderWithAccounts(
      <AccountRows onNotice={vi.fn()} />,
      accounts({
        looks: [
          look({ id: 'empty', name: 'Empty slot', hold: { kind: 'wait', word: 'Empty' } }),
          ...looks,
          look({ id: 'low', name: 'Low slot', five: 4 }),
          look({ id: 'unknown', name: 'Unknown', week: null }),
          look({ id: 'best', name: 'Best', rec: true, five: 30 }),
          look({ id: 'other', name: 'Other', program: 'codex', five: 70, week: 90 }),
        ],
      }),
    )
    expect(Array.from(container.querySelectorAll('.nm b'), (el) => el.textContent)).toEqual([
      'Best',
      'Other',
      'Aurora',
      'Low slot',
      'Unknown',
      'Borealis',
      'Empty slot',
    ])
  })

  it('puts the recommendation first and shows the program, age, status and both resets', () => {
    const more = [
      look({
        id: 'c',
        program: 'codex',
        name: 'Comet',
        rec: true,
        fiveSub: 'resets 12:34',
        weekSub: 'resets Mon 15:00',
      }),
      look({ id: 'd', name: 'Dust', rec: false, five: null, week: null, numbers: 'No numbers yet' }),
      look({ id: 'e', name: 'East', rec: false, five: 3, numbers: 'Updated 9 hours ago (stale)' }),
    ]
    const { container } = renderWithAccounts(
      <AccountRows onNotice={vi.fn()} />,
      accounts({ looks: [...looks.map((a) => ({ ...a, rec: false })), ...more] }),
    )
    expect(row('Comet').getByText('Recommended')).toBeVisible()
    expect(container.querySelector('.arow')).toHaveTextContent('Comet')
    for (const text of ['Codex', 'Ready', 'resets 12:34', 'resets Mon 15:00'])
      expect(row('Comet').getByText(text)).toBeVisible()
    expect(row('Dust').getByText('Not known')).toBeVisible()
    expect(row('Dust').getByText('No numbers yet')).toBeVisible()
    expect(row('Dust').getAllByText('--')).toHaveLength(2)
    expect(row('Dust').queryByText('100%')).toBeNull()
    expect(row('East').getByText(/stale/)).toBeVisible()
    expect(row('East').getByText('Low')).toBeVisible()
    expect(row('Borealis').getByText('Signed out')).toBeVisible()
    expect(row('Aurora').getByText('Claude')).toBeVisible()
  })

  it('shows each account with its state, spend, usage and advice', () => {
    setup()
    const a = row('Aurora')
    expect(a.queryByText('Active')).toBeNull()
    expect(a.getByText('Spent today $1.50, 7 days $120')).toBeInTheDocument()
    expect(a.getByText('80%')).toBeInTheDocument()
    expect(a.getByText('Use it up before Friday')).toHaveClass('advice', 'warn')
    const b = row('Borealis')
    expect(b.getByText('4%')).toBeInTheDocument()
    expect(b.getByText('--')).toBeInTheDocument()
    expect(b.getByRole('button', { name: 'Log in' })).toHaveClass('danger')
  })

  it('keeps both usage bars but hides the login action for a read-only account', () => {
    const managed = look({ id: 'other', name: 'Codex', readOnly: true, plan: 'ChatGPT Plus' })
    renderWithAccounts(<AccountRows onNotice={vi.fn()} />, accounts({ looks: [...looks, managed] }))
    const account = row('Codex')
    expect(account.getByText('ChatGPT Plus')).toBeInTheDocument()
    expect(account.getByText('5 hours left')).toBeInTheDocument()
    expect(account.getByText('Week left')).toBeInTheDocument()
    expect(account.queryByRole('button')).not.toBeInTheDocument()
  })

  it('opens one log-in tab and says how to sign in', async () => {
    const server = fakeServer({ 'POST /api/login': { ok: true, tab: 't1', name: 'login', account: 'a2' } })
    const { onNotice, user } = setup()
    await user.click(row('Borealis').getByRole('button', { name: 'Log in' }))
    await waitFor(() => {
      expect(onNotice).toHaveBeenCalledWith({
        text: 'Opened a log-in tab for Borealis in the terminal: type /login there and sign in.',
        tab: true,
      })
    })
    expect(server.posts).toEqual([['/api/login', { account: 'a2' }]])
  })

  it('refreshes every account and says which gave no numbers', async () => {
    fakeServer({ 'POST /api/refresh-usage': { failed: { a1: 'timed out' } } })
    const { onReload, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(await screen.findByText('Refresh got no numbers: timed out')).toBeInTheDocument()
    expect(onReload).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled()
  })

  it('says when the refresh failed', async () => {
    fakeServer({ 'POST /api/refresh-usage': { status: 500, body: { error: 'down' } } })
    const { onNotice, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    await waitFor(() => {
      expect(onNotice).toHaveBeenCalledWith({ error: true, text: 'Refresh failed: down' })
    })
  })

  it('says it is reading while there are no accounts', () => {
    renderWithAccounts(<AccountRows onNotice={vi.fn()} />, accounts({ looks: [] }))
    expect(screen.getByText('Reading the accounts…')).toBeInTheDocument()
  })
})
