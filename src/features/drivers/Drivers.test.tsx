import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithAccounts } from '../../../test/accounts'
import { fakeServer } from '../../../test/api'
import type { Driver } from '../../api/types'
import { Drivers } from './Drivers'

const driver = (over: Partial<Driver>): Driver => ({
  card: '7',
  id: `ASK-${over.card ?? '7'}`,
  state: 'running',
  pause: null,
  jobs: { done: 2, total: 5 },
  account: { slot: 'a1' },
  decisions: [],
  ...over,
})

function setup(drivers: Driver[], actions: Record<string, unknown> = {}) {
  const server = fakeServer({ 'GET /api/drivers': { drivers }, ...actions })
  renderWithAccounts(<Drivers shown />)
  return { server, user: userEvent.setup() }
}

describe('Drivers', () => {
  it('lists the drivers, busiest first, and folds the finished ones away', async () => {
    const { user } = setup([
      driver({ card: '1', state: 'done' }),
      driver({ card: '2', state: 'paused', pause: { at: '2026-03-02 10:00:00', why: 'waiting on a fix' } }),
      driver({ card: '3' }),
    ])
    expect(await screen.findByText('ASK-3')).toBeInTheDocument()
    const cards = screen.getAllByText(/^ASK-/).map((e) => e.textContent)
    expect(cards).toEqual(['ASK-3', 'ASK-2'])
    expect(screen.getAllByTitle('2 of 5 jobs done')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Show 1 finished drivers' }))
    expect(screen.getByText('ASK-1')).toBeInTheDocument()
  })

  it('pauses only with a reason', async () => {
    const { server, user } = setup([driver({})], {
      'POST /api/driver': { ok: true, op: 'pause', card: '7', id: 'ASK-7', output: 'step 1\npaused' },
    })
    await user.click(await screen.findByText('ASK-7'))
    const pause = screen.getByRole('button', { name: 'Pause' })
    expect(pause).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Why pause' }), 'lunch')
    await user.click(pause)
    expect(await screen.findByText('ASK-7 pause: paused')).toBeInTheDocument()
    expect(server.posts).toEqual([['/api/driver', { card: '7', op: 'pause', why: 'lunch' }]])
  })

  it('answers a question: a full live run needs the owner words', async () => {
    const { server, user } = setup(
      [driver({ decisions: [{ card: '7', kind: 'full_live', text: 'May job 3 run the full suite?', job: 'j3' }] })],
      { 'POST /api/driver': { ok: true, op: 'yes', card: '7', id: 'ASK-7' } },
    )
    await user.click(await screen.findByText('ASK-7'))
    expect(screen.getByTitle('1 question for you')).toHaveTextContent('1')
    await user.type(screen.getByRole('textbox', { name: 'Why it may run the full live suite' }), 'release day')
    await user.click(screen.getByRole('button', { name: 'Yes, run it' }))
    await waitFor(() => {
      expect(server.posts).toEqual([['/api/driver', { card: '7', op: 'yes', job: 'j3', why: 'release day' }]])
    })
  })

  it('says why an action failed', async () => {
    const { user } = setup([driver({ state: 'paused' })], {
      'POST /api/driver': { status: 400, body: { error: 'no such driver' } },
    })
    await user.click(await screen.findByText('ASK-7'))
    await user.click(screen.getByRole('button', { name: 'Go' }))
    expect(await screen.findByText('no such driver')).toBeInTheDocument()
  })

  it('says when none runs', async () => {
    setup([])
    expect(await screen.findByText(/No driver is running/)).toBeInTheDocument()
  })
})
