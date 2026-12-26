import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { accounts, renderWithAccounts } from '../../../test/accounts'
import { fakeServer } from '../../../test/api'
import { look } from '../../../test/fixtures'
import { AccountRows } from './AccountRows'

const looks = [
  look({ advice: 'Use it up before Friday', adviceTone: 'warn' }),
  look({ id: 'a2', name: 'Borealis', email: 'bo@example.com', bad: true, status: 'expired', five: 4, week: null }),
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
  it('shows each account with its state, spend, usage and advice', () => {
    setup()
    const a = row('Aurora')
    expect(a.getByText('Active')).toHaveClass('status', 'accent')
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
        text: 'Opened a log-in tab for Borealis in the terminal: type /login there and sign in as bo@example.com.',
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
