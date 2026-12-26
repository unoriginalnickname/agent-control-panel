import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { accounts, renderWithAccounts } from '../../../test/accounts'
import { fakeServer } from '../../../test/api'
import { NOW } from '../../../test/fixtures'
import type { SheetDraft } from '../../api/types'
import { StartSheet } from './StartSheet'

const draft: SheetDraft = {
  title: 'LOGIN-FIX - The login page forgets the user',
  card: 42,
  card_id: 'TASK-42',
  card_status: 'Planned',
  kind: 'work',
  handoff: null,
  folder: '/work/app',
  profile: 'lean',
  profiles: [{ id: 'lean', label: 'Lean' }],
  account: 'a1',
  accounts: [{ id: 'a1', label: 'Aurora', startable: true }],
  message: 'Fix card 42.',
  on_card: [{ label: 'Borealis', account: 'a2', at: '2026-03-14 09:00:00' }],
}

function setup(answer: unknown = draft) {
  const server = fakeServer({
    'GET /api/launch': answer,
    'GET /api/models': (_: unknown, url: string) =>
      url.endsWith('codex')
        ? {
            program: 'codex',
            models: [
              { id: 'small', efforts: ['low', 'medium'], default_effort: 'medium' },
              { id: 'large', efforts: ['high'], default_effort: 'high' },
            ],
          }
        : { program: 'claude', models: [{ id: 'sonnet', efforts: ['high'] }] },

    'POST /api/launch': { ok: true, tab: 't1', name: 'login-fix', account: 'a1' },
  })
  const props = { onClose: vi.fn(), onStarted: vi.fn() }
  const costs = { cards: [{ card: 42, id: 'TASK-42', usd: 12.5, usd_week: 2, sessions: 3 }] }
  renderWithAccounts(<StartSheet request={{ card: 42, kind: 'work' }} now={NOW} {...props} />, accounts({ costs }))
  return { server, ...props, user: userEvent.setup() }
}

describe('StartSheet', () => {
  it('uses the selected program catalog and leaves the card worktree to the server', async () => {
    const { user, server } = setup({ ...draft, programs: ['claude', 'codex'] })
    await user.selectOptions(await screen.findByLabelText('Program'), 'codex')
    await screen.findByRole('option', { name: 'small' })
    expect(screen.getByLabelText('Effort')).toHaveValue('medium')
    await user.selectOptions(screen.getByLabelText('Model'), 'large')
    expect(screen.getByLabelText('Effort')).toHaveValue('high')
    expect(screen.queryByRole('option', { name: 'low' })).toBeNull()
    await user.selectOptions(screen.getByLabelText('Model'), 'small')
    await user.selectOptions(screen.getByLabelText('Effort'), 'low')
    await user.click(screen.getByRole('button', { name: 'Start agent' }))
    expect(server.posts[0]).toEqual([
      '/api/launch',
      { card: 42, kind: 'work', handoff: null, program: 'codex', model: 'small', effort: 'low' },
    ])
  })

  it('names a card of another board by its id', async () => {
    setup({ ...draft, card: 'ASK-8', card_id: 'ASK-8', title: 'BOARD-SPACE: the board is narrow' })
    expect(await screen.findByRole('heading', { name: 'ASK-8 BOARD-SPACE' })).toBeInTheDocument()
  })

  it('shows the server draft: the card, its spend and who is on it', async () => {
    const { server } = setup()
    expect(await screen.findByRole('heading', { name: 'TASK-42 LOGIN-FIX' })).toBeInTheDocument()
    expect(screen.getByText('The login page forgets the user (Planned)')).toBeInTheDocument()
    expect(screen.getByText(/Spent on this card so far/)).toHaveTextContent(
      'Spent on this card so far: $12.50 in 3 sessions, $2.00 of it this week (API-equivalent).',
    )
    expect(screen.getByText(/Already on this card/)).toHaveTextContent('Borealis, started 09:00')
    expect(server.fetch).toHaveBeenCalledWith('/api/launch?card=42&kind=work', expect.anything())
  })

  it('starts an agent with the edited message', async () => {
    const { server, user, onStarted, onClose } = setup()
    const message = await screen.findByRole('textbox', { name: 'First message to the agent' })
    await user.type(message, ' Add a test.')
    await user.click(screen.getByRole('button', { name: 'Start agent' }))
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
    expect(server.posts[0]).toEqual([
      '/api/launch',
      {
        card: 42,
        kind: 'work',
        handoff: null,
        message: 'Fix card 42. Add a test.',
        account: 'a1',
        profile: 'lean',
        folder: '/work/app',
      },
    ])
    expect(onStarted).toHaveBeenCalledWith({
      text: 'Started "login-fix" in Agent terminals. The card shows it while it runs.',
      tab: 't1',
    })
  })

  it('leaves the message to the server when nobody edited it', async () => {
    const { server, user, onClose } = setup()
    await user.click(await screen.findByRole('button', { name: 'Start agent' }))
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
    expect(server.posts[0]?.[1]).toStrictEqual({
      card: 42,
      kind: 'work',
      handoff: null,
      account: 'a1',
      profile: 'lean',
      folder: '/work/app',
    })
  })

  it.each([
    [{ card: 42, kind: 'work' as const }, 'Card 42', 'Reading the card…'],
    [{ card: 'ASK-8', kind: 'review' as const }, 'ASK-8', 'Reading the card…'],
    [{ handoff: 'h1' }, 'Handoff', 'Reading the handoff…'],
  ])('says what it is loading until the draft is in: %o', (request, heading, reading) => {
    fakeServer({ 'GET /api/launch': () => new Promise(() => undefined) })
    renderWithAccounts(<StartSheet request={request} now={NOW} onClose={vi.fn()} onStarted={vi.fn()} />)
    expect(screen.getByRole('heading')).toHaveTextContent(new RegExp(`^${heading}$`))
    expect(screen.getByText(reading)).toBeInTheDocument()
  })

  it('names the card also when its draft could not be made', async () => {
    setup({ profiles: [], accounts: [], sheet_error: 'no such card' })
    await screen.findByText('no such card')
    expect(screen.getByRole('heading')).toHaveTextContent(/^Card 42$/)
  })

  it('will not start with an empty message', async () => {
    const { user } = setup()
    const message = await screen.findByRole('textbox', { name: 'First message to the agent' })
    await user.clear(message)
    expect(screen.getByRole('button', { name: 'Start agent' })).toBeDisabled()
  })

  it('closes on Escape, Cancel or a click beside it', async () => {
    const { user, onClose } = setup()
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    const back = document.querySelector('.sheet-back')
    if (!back) throw new Error('no backdrop')
    await user.pointer({ keys: '[MouseLeft]', target: back })
    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('says when the draft could not be made', async () => {
    setup({ ...draft, sheet_error: 'no such card' })
    expect(await screen.findByText('no such card')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start agent' })).not.toBeInTheDocument()
  })
})
