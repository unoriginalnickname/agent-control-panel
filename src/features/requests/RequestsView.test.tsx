import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeServer } from '../../../test/api'
import type { RequestsAnswer } from '../../api/types'
import { demoRequests } from '../../demo/data/requests'
import { DemoServer } from '../../demo/server'
import { StatsTab } from '../stats/StatsTab'
import { whoAsked } from './requestText'
import { RequestsView } from './RequestsView'

const NOW = new Date('2026-03-14T12:00:00Z').getTime()
const TESTS = 'one command that runs the tests of the files I changed'
const DATA = 'sample data with more than one shopping list'

/** The Stats tab on its Requests view, with the demo's server behind it. */
async function setup(routes: Record<string, unknown> = {}) {
  const demo = new DemoServer(NOW, 'https://demo.example/app/')
  const server = fakeServer({
    'GET /api/agent-stats': { runs: [], days: 7 },
    'GET /api/requests': () => demo.handle('GET', '/api/requests', undefined).body,
    'POST /api/requests': (body: unknown) => {
      const r = demo.handle('POST', '/api/requests', body)
      return r.status === 200 ? r.body : r
    },
    ...routes,
  })
  render(<StatsTab shown />)
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Requests' }))
  return { server, user }
}

const table = () => screen.findByRole('table', { name: 'Requests' })
/** Each row as its cells' texts, without the button that opens it. */
const rows = async () =>
  within(await table())
    .getAllByRole('row')
    .slice(1)
    .map((r) =>
      within(r)
        .getAllByRole('cell')
        .slice(1)
        .map((c) => c.textContent),
    )
const open = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
  await user.click(within(await table()).getByRole('button', { name: `Details of ${text}` }))
}

describe('RequestsView', () => {
  it('lists the open requests, most asked first, with the cards', async () => {
    await setup()
    const got = await rows()
    expect(got.map((r) => r.slice(0, 3))).toEqual([
      ['3', TESTS, 'TASK-9, TASK-14, TASK-12'],
      ['1', DATA, 'TASK-7'],
    ])
    expect(got[0]?.[3]).toMatch(/\d\d:\d\d$/)
    expect(screen.queryByRole('group', { name: 'How far back' })).not.toBeInTheDocument()
  })

  it('shows the answered ones when asked to, and only then a state', async () => {
    const { user } = await setup()
    const state = async () => within(await table()).queryByRole('columnheader', { name: 'State' })
    expect(await state()).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Show answered' }))
    expect(await state()).toBeInTheDocument()
    expect((await rows()).map((r) => r[4])).toEqual(['new', 'new', 'card made: TASK-12', 'declined'])
  })

  it('opens a request to who asked, in their own words', async () => {
    const { user } = await setup()
    await open(user, TESTS)
    expect(screen.getByText(/^TASK-14 · card note · /)).toBeInTheDocument()
    expect(screen.getByText('which tests go with the import code')).toBeInTheDocument()
    // the card is said once: an agent's name mostly begins with it
    expect(screen.getByText(/^TASK-12 PANTRY SEARCH · /)).toBeInTheDocument()
  })

  it('leaves the card out only when the name of the agent begins with that card', () => {
    const who = (card: string | null, agent: string | null) => whoAsked({ card, agent, at: null }, NOW)
    expect(who('DEV-8', 'dev-8 · 00:40')).toBe('dev-8 · 00:40')
    expect(who('DEV-8', 'DEV-88 LABELS')).toBe('DEV-8 · DEV-88 LABELS')
    expect(who('DEV-8', 'helper · 00:40')).toBe('DEV-8 · helper · 00:40')
    expect(who(null, 'helper · 00:40')).toBe('helper · 00:40')
    expect(who('DEV-8', null)).toBe('DEV-8 · card note')
  })

  it('counts the lines that are no request, and shows them with the reason', async () => {
    const { user } = await setup()
    await table()
    const line = screen.getByText('none, the card said it all')
    expect(line).not.toBeVisible()
    await user.click(screen.getByText('2 lines not counted'))
    expect(line).toBeVisible()
    expect(screen.getByText(/^says none · TASK-14 IMPORT · /)).toBeInTheDocument()
    expect(screen.getByText(/^a quote · TASK-9 · card note · /)).toBeInTheDocument()
  })

  it('says nothing of skipped lines when there are none', async () => {
    await setup({ 'GET /api/requests': { requests: demoRequests(NOW), skipped: [] } })
    await table()
    expect(screen.queryByText(/not counted/)).not.toBeInTheDocument()
  })

  it('cuts a long request in the list to join with', async () => {
    const long = 'a very long request '.repeat(250).trim()
    const [first, second] = demoRequests(NOW)
    const { user } = await setup({ 'GET /api/requests': { requests: [first, { ...second, text: long }] } })
    await open(user, TESTS)
    const option = within(screen.getByRole('combobox', { name: 'The same as another request' })).getAllByRole(
      'option',
    )[1]
    expect(option?.textContent).toMatch(/^a very long request .*…$/)
    expect(option?.textContent.length).toBeLessThan(100)
  })

  it('takes the id of a card that was made, and says why another one is refused', async () => {
    const { server, user } = await setup()
    await open(user, DATA)
    const made = screen.getByRole('button', { name: 'Card made' })
    expect(made).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Card that was made for it' }), 'TASK-9999')
    await user.click(made)
    expect(await screen.findByText(/no card TASK-9999/)).toBeInTheDocument()
    expect(await rows()).toHaveLength(3) // two requests and the opened one
    const box = screen.getByRole('textbox', { name: 'Card that was made for it' })
    await user.clear(box)
    await user.type(box, 'TASK-12')
    await user.click(screen.getByRole('button', { name: 'Card made' }))
    expect(await screen.findByText('3', { selector: '.requests-sum b' })).toBeInTheDocument()
    expect(server.posts.at(-1)).toEqual(['/api/requests', { id: 'a2', state: 'card', card: 'TASK-12' }])
    expect(screen.queryByText(/no card TASK-9999/)).not.toBeInTheDocument()
  })

  it('declines a request with a reason, and opens it again', async () => {
    const { server, user } = await setup()
    await table()
    await user.click(screen.getByRole('checkbox', { name: 'Show answered' }))
    await open(user, DATA)
    await user.type(screen.getByRole('textbox', { name: 'Why it is declined' }), 'one is enough')
    await user.click(screen.getByRole('button', { name: 'Decline' }))
    expect(await screen.findByText('Declined because: one is enough')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Open again' }))
    expect(server.posts.at(-1)).toEqual(['/api/requests', { id: 'a2', state: 'new' }])
  })

  it('joins two requests that ask for the same, and takes them apart', async () => {
    const { user } = await setup()
    await open(user, DATA)
    await user.selectOptions(screen.getByRole('combobox', { name: 'The same as another request' }), TESTS)
    expect((await rows()).map((r) => r[0])).toEqual(['4'])
    await open(user, TESTS)
    expect(screen.getByText(`Joined: ${DATA}`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Not the same' }))
    expect(within(await table()).getByRole('button', { name: `Details of ${DATA}` })).toBeInTheDocument()
  })

  it('says what the server could not read, beside the list it has', async () => {
    const answer: RequestsAnswer = { requests: demoRequests(NOW), error: 'wishes.log has a damaged line (3)' }
    await setup({ 'GET /api/requests': answer })
    expect(await screen.findByText(/damaged line/)).toBeInTheDocument()
    expect(await rows()).toHaveLength(2)
  })

  it('asks for nothing while the tab is hidden', async () => {
    const server = fakeServer({ 'GET /api/requests': { requests: [] } })
    render(<RequestsView shown={false} now={NOW} />)
    await new Promise((r) => setTimeout(r, 50))
    expect(server.fetch).not.toHaveBeenCalled()
  })

  it('asks for the requests only when they are shown', async () => {
    const server = fakeServer({ 'GET /api/agent-stats': { runs: [], days: 7 }, 'GET /api/requests': { requests: [] } })
    render(<StatsTab shown />)
    await screen.findByRole('table', { name: 'Agent runs' })
    const asked = () => server.fetch.mock.calls.map((c) => String(c[0]))
    expect(asked()).not.toContain('/api/requests')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Requests' }))
    expect(await screen.findByText('No open requests.')).toBeInTheDocument()
    expect(asked()).toContain('/api/requests')
  })
})
