import { describe, expect, it, vi } from 'vitest'
import manifest from '../../public/demo/example-plugin/plugin.json'
import type {
  Backlog,
  DriversAnswer,
  HubState,
  LaunchOptions,
  LaunchResult,
  PluginsAnswer,
  SheetDraft,
  TodoList,
} from '../api/types'
import type { DemoTab } from './bridge'
import { ACCOUNTS, RECOMMENDED } from './data/accounts'
import { DemoServer } from './server'

const NOW = new Date('2026-03-14T12:00:00').getTime()
const BASE = 'https://demo.example/app/'

const make = () => new DemoServer(NOW, BASE)
const makeWithDrivers = () => new DemoServer(NOW, BASE, { drivers: true })
const get = (s: DemoServer, path: string): unknown => {
  const r = s.handle('GET', path, undefined)
  expect(r.status).toBe(200)
  return r.body
}
const post = (s: DemoServer, path: string, body: unknown) => s.handle('POST', path, body)
const errorOf = (body: unknown) => (body as { error: string }).error

describe('routes', () => {
  it('answers every GET the page makes', () => {
    const s = make()
    for (const path of [
      '/api/state',
      '/api/plugins',
      '/api/launch',
      '/api/backlog',
      '/api/board',
      '/api/todo',
      '/api/costs',
      '/api/check',
      '/api/agent-stats',
      '/api/requests',
      '/api/tests',
    ]) {
      expect(s.handle('GET', path, undefined).status, path).toBe(200)
    }
  })

  it('answers an unknown route with 404 and says which', () => {
    const r = make().handle('GET', '/api/nope', undefined)
    expect(r.status).toBe(404)
    expect(errorOf(r.body)).toContain('GET /api/nope')
  })

  it('serves the stand-in pages from the build base', () => {
    const s = make()
    expect((get(s, '/api/board') as { url: string }).url).toBe('https://demo.example/app/demo/board.html')
    const [terminal] = (get(s, '/api/plugins') as PluginsAnswer).plugins
    expect(terminal?.page).toBe('https://demo.example/app/demo/terminal.html')
    expect(terminal?.place).toBe('agents')
  })

  it('lists the example plug-in from its folder, so it gets a tab', () => {
    const s = make()
    s.addPlugin('demo/example-plugin/', manifest)
    const [, example] = (get(s, '/api/plugins') as PluginsAnswer).plugins
    expect(example).toMatchObject({
      id: 'example',
      name: 'Example plug-in',
      running: true,
      page: 'https://demo.example/app/demo/example-plugin/index.html',
    })
    expect(example?.place).toBeUndefined()
  })
})

describe('state', () => {
  it('lists the three accounts and recommends one of them', () => {
    const state = get(make(), '/api/state') as HubState
    expect(state.accounts?.slots.map((a) => a.id)).toEqual(ACCOUNTS.map((a) => a.id))
    expect(state.recommended?.id).toBe(RECOMMENDED)
  })

  it('gives no list of things that need the owner', () => {
    expect(get(make(), '/api/state')).not.toHaveProperty('needs_you')
  })

  it('shows the Now part of the to-do list', () => {
    const s = make()
    const now = (get(s, '/api/todo') as TodoList).parts.find((p) => p.name === 'Now')
    expect((get(s, '/api/state') as HubState).todo_now).toEqual(now?.items)
  })
})

describe('costs', () => {
  it('says "counting" (an empty answer) for the first moment, then the spend', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW + 500)
    const s = make()
    expect(get(s, '/api/costs') as object).toEqual({})
    vi.spyOn(Date, 'now').mockReturnValue(NOW + 5000)
    expect((get(s, '/api/costs') as { accounts: object }).accounts).toBeDefined()
  })
})

describe('launch', () => {
  it('offers the folder, profiles and startable accounts', () => {
    const opts = get(make(), '/api/launch') as LaunchOptions
    expect(opts.profiles.map((p) => p.id)).toEqual(['worker', 'deep'])
    expect(opts.accounts.every((a) => a.startable)).toBe(true)
  })

  it('drafts a start sheet for a card, and says when the card does not exist', () => {
    const s = make()
    const review = get(s, '/api/launch?card=5&kind=review') as SheetDraft
    expect(review.card).toBe(5)
    expect(review.kind).toBe('review')
    expect(review.message).toContain('TASK-5')
    expect((get(s, '/api/launch?card=5&kind=other') as SheetDraft).kind).toBe('work')
    expect((get(s, '/api/launch?card=9999') as SheetDraft).sheet_error).toContain('9999')
  })

  it('starts a tab in the terminal, tells the listeners and marks the card as worked on', () => {
    const s = make()
    const bridge = s.bridge()
    const seen: DemoTab[] = []
    const stop = bridge.onSpawn((t) => seen.push(t))
    const before = bridge.terminal().tabs.length

    const r = post(s, '/api/launch', { folder: '~/x', profile: 'deep', account: 'nova', card: 7, kind: 'review' })
    const res = r.body as LaunchResult
    expect(res).toMatchObject({ ok: true, name: 'Review TASK-7', account: 'nova' })
    expect(bridge.terminal().tabs).toHaveLength(before + 1)
    expect(seen.map((t) => t.id)).toEqual([res.tab])
    expect((get(s, '/api/state') as HubState).on_card?.['7']?.[0]).toMatchObject({ account: 'nova', kind: 'review' })

    stop()
    post(s, '/api/launch', { folder: '~/x', profile: 'worker', account: 'nova' })
    expect(seen).toHaveLength(1)
  })

  it('falls back to the recommended account and a plain new agent', () => {
    const res = post(make(), '/api/launch', { folder: '~/x', profile: 'worker', account: 'someone-else' })
      .body as LaunchResult
    expect(res).toMatchObject({ name: 'New agent', account: RECOMMENDED })
  })

  it('offers a review from the tabs that work on a card, not from a review', () => {
    const s = make()
    const spawned: DemoTab[] = []
    s.bridge().onSpawn((t) => spawned.push(t))
    expect(
      s
        .bridge()
        .terminal()
        .tabs.filter((t) => t.reviewCard),
    ).toHaveLength(2)
    post(s, '/api/launch', { card: 7, kind: 'work' })
    post(s, '/api/launch', { card: 7, kind: 'review' })
    post(s, '/api/launch', { folder: '~/x' })
    expect(spawned.map((t) => t.reviewCard)).toEqual([7, undefined, undefined])
  })

  it('reads a card number given as text, and ignores a kind it does not know', () => {
    const s = make()
    const res = post(s, '/api/launch', { card: '150', kind: 'party' }).body as LaunchResult
    expect(res.name).not.toBe('New agent')
    expect(res.name).not.toMatch(/^Review/)
  })

  it('refuses a body that is not an object', () => {
    expect(post(make(), '/api/launch', 'go').status).toBe(400)
  })
})

describe('login', () => {
  it('opens a login tab for a known account only', () => {
    const s = make()
    expect(post(s, '/api/login', { account: 'tide' }).body).toMatchObject({ ok: true, account: 'tide' })
    expect(s.bridge().terminal().tabs.at(-1)?.name).toBe('log in Tide')
    expect(post(s, '/api/login', { account: 'nobody' }).status).toBe(400)
  })
})

describe('drivers', () => {
  const drivers = (s: DemoServer) => (get(s, '/api/drivers') as DriversAnswer).drivers
  const asking = (s: DemoServer) => {
    const d = drivers(s).find((x) => x.decisions.length > 0)
    if (!d) throw new Error('the demo starts with a driver that asks')
    return d
  }

  it('are off by default: not in the state, and both routes answer 404', () => {
    const s = make()
    expect(get(s, '/api/state')).not.toHaveProperty('drivers')
    expect(s.handle('GET', '/api/drivers', undefined).status).toBe(404)
    expect(post(s, '/api/driver', { card: 150, op: 'start', account: 'tide' }).status).toBe(404)
    expect(get(makeWithDrivers(), '/api/state')).toHaveProperty('drivers')
  })

  it('pauses with a reason and goes again', () => {
    const s = makeWithDrivers()
    const { card } = asking(s)
    expect(post(s, '/api/driver', { card, op: 'pause' }).status).toBe(400)
    expect(post(s, '/api/driver', { card, op: 'pause', why: 'lunch' }).status).toBe(200)
    expect(drivers(s).find((d) => d.card === card)).toMatchObject({ state: 'paused', pause: { why: 'lunch' } })
    post(s, '/api/driver', { card, op: 'go' })
    expect(drivers(s).find((d) => d.card === card)).toMatchObject({ state: 'running', pause: null })
  })

  it('answering a decision removes it', () => {
    const s = makeWithDrivers()
    const d = asking(s)
    post(s, '/api/driver', { card: d.card, op: 'yes', job: d.decisions[0]?.job })
    expect(drivers(s).find((x) => x.card === d.card)?.decisions).toEqual([])
  })

  it('starts a driver once per card and refuses unknown cards and ops', () => {
    const s = makeWithDrivers()
    expect(post(s, '/api/driver', { card: 150, op: 'start', account: 'tide' }).status).toBe(200)
    expect(drivers(s)[0]).toMatchObject({ card: '150', state: 'running' })
    expect(post(s, '/api/driver', { card: 150, op: 'start' }).status).toBe(409)
    expect(post(s, '/api/driver', { card: 151, op: 'go' }).status).toBe(404)
    expect(post(s, '/api/driver', { card: 150 }).status).toBe(400)
  })

  it('refuses an op it does not know, and a reason that is not text', () => {
    const s = makeWithDrivers()
    const { card } = asking(s)
    expect(errorOf(post(s, '/api/driver', { card, op: 'explode' }).body)).toBe('no op')
    expect(post(s, '/api/driver', { card, op: 'pause', why: 42 }).status).toBe(400)
  })
})

describe('to-do', () => {
  const todo = (s: DemoServer) => get(s, '/api/todo') as TodoList
  const part = (s: DemoServer, name: string) => todo(s).parts.find((p) => p.name === name)?.items ?? []

  it('adds an item at the top and reads a trailing #topic', () => {
    const s = make()
    expect(post(s, '/api/todo', { op: 'add', part: 'Soon', text: '  Buy coffee #home ' }).status).toBe(200)
    expect(part(s, 'Soon')[0]).toEqual({ text: 'Buy coffee', done: false, topic: 'home' })
    expect(post(s, '/api/todo', { op: 'add', part: 'Soon', text: 'two\nlines' }).status).toBe(400)
    expect(post(s, '/api/todo', { op: 'add', part: 'Later', text: 'x' }).status).toBe(400)
  })

  it('ticks an item, and refuses when the page read an older list', () => {
    const s = make()
    const [first] = part(s, 'Now')
    expect(post(s, '/api/todo', { op: 'tick', part: 'Now', index: 0, text: first?.text }).status).toBe(200)
    expect(part(s, 'Now')[0]?.done).toBe(true)
    expect(post(s, '/api/todo', { op: 'tick', part: 'Now', index: 0, text: 'something else' }).status).toBe(409)
    expect(post(s, '/api/todo', { op: 'tick', part: 'Now', index: 99 }).status).toBe(400)
  })

  it('moves an item to the top of another part', () => {
    const s = make()
    const [first] = part(s, 'Someday')
    post(s, '/api/todo', { op: 'move', part: 'Someday', index: 0, to: 'Now' })
    expect(part(s, 'Now')[0]).toEqual(first)
    expect(part(s, 'Someday')).not.toContainEqual(first)
    expect(post(s, '/api/todo', { op: 'move', part: 'Now', index: 0, to: 'Nowhere' }).status).toBe(400)
  })

  it('refuses an index or op of the wrong kind', () => {
    const s = make()
    const [first] = part(s, 'Now')
    expect(post(s, '/api/todo', { op: 'tick', part: 'Now', index: '0', text: first?.text }).status).toBe(400)
    expect(post(s, '/api/todo', { op: 'erase', part: 'Now', index: 0 }).status).toBe(400)
    expect(part(s, 'Now')[0]).toEqual(first)
  })

  it('keeps each server its own list', () => {
    const a = make()
    post(a, '/api/todo', { op: 'add', part: 'Now', text: 'only in a' })
    expect(part(make(), 'Now').map((i) => i.text)).not.toContain('only in a')
  })
})

describe('the rest', () => {
  it('cycles through the demo folders on Pick folder', () => {
    const s = make()
    const a = (post(s, '/api/pick-folder', {}).body as { folder: string }).folder
    const b = (post(s, '/api/pick-folder', {}).body as { folder: string }).folder
    expect(a).not.toBe(b)
  })

  it('accepts usage refreshes and trace lines', () => {
    const s = make()
    expect(post(s, '/api/refresh-usage', {}).body).toEqual({ failed: {} })
    expect(post(s, '/api/trace', { lines: [] }).status).toBe(200)
  })

  it('gives the board stand-in every card', () => {
    expect(make().bridge().board()).toHaveLength((get(make(), '/api/backlog') as Backlog).cards.length)
  })
})
