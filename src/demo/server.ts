import type {
  AgentRequest,
  CheckAnswer,
  Costs,
  Driver,
  DriverResult,
  DriverOp,
  DriversAnswer,
  HubState,
  LaunchOptions,
  LaunchResult,
  LoginResult,
  PickFolderResult,
  Plugin,
  PluginsAnswer,
  RefreshUsageResult,
  RequestState,
  RequestsAnswer,
  SheetDraft,
  SheetKind,
  TestsAnswer,
  TodoAction,
  TodoList,
} from '../api/types'
import type { BoardCard, DemoBridge, DemoTab, DemoTerminal } from './bridge'
import { MINUTE, isoAt, stampOf } from './clock'
import { ACCOUNTS, EVERYDAY, RECOMMENDED, SPEND, accountSlots } from './data/accounts'
import { cardName, loginScript, newAgentScript, reviewScript, startTerminal, workScript } from './data/agents'
import { backlogAnswer, backlogCards, type DemoCard } from './data/backlog'
import { demoRequests, demoSkipped } from './data/requests'
import { demoStats } from './data/stats'
import { demoTests } from './data/tests'
import { TODO } from './data/todo'

/** An answer as the real server gives it: a status and a JSON body. */
export interface Reply {
  status: number
  body: unknown
}

const ok = (body: unknown): Reply => ({ status: 200, body })
const fail = (status: number, error: string): Reply => ({ status, body: { error } })

/** The messages the terminal stand-in understands and sends (the real terminal's manifest says the same). */
const TERMINAL_USES = ['accounts', 'theme', 'shown', 'tablist', 'select', 'close', 'view', 'add', 'rename', 'parent']
const TERMINAL_GIVES = ['sheet', 'tab', 'open', 'tabs']

const PROFILES = [
  { id: 'worker', label: 'Worker (fast model, medium effort)' },
  { id: 'deep', label: 'Deep (largest model, high effort)' },
]
const FOLDERS = ['~/code/pantry', '~/code/pantry-mobile', '~/code/pantry-api']

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

// Request fields are read one by one and checked, the way the real server must: the body is whatever was posted.
type Body = Record<string, unknown>

/** What a plug-in folder's plugin.json says. */
export type PluginManifest = Pick<Plugin, 'id' | 'name' | 'uses' | 'gives'> & { page: string }
/** A text field, or undefined. */
const str = (body: Body, key: string): string | undefined => {
  const v = body[key]
  return typeof v === 'string' ? v : undefined
}
/** The card number, which the page may send as text or as a number; undefined if neither. */
const cardField = (body: Body): string | undefined => {
  const v = body.card
  return typeof v === 'number' ? String(v) : str(body, 'card')
}
/** A whole-number field, or undefined. */
const int = (body: Body, key: string): number | undefined => {
  const v = body[key]
  return typeof v === 'number' && Number.isInteger(v) ? v : undefined
}
/** A field that must be one of `options`, or undefined. */
const oneOf = <T extends string>(body: Body, key: string, options: readonly T[]): T | undefined =>
  options.find((o) => o === body[key])

const SHEET_KINDS: readonly SheetKind[] = ['work', 'review', 'continue']
const DRIVERS_OFF = 'drivers are off in this demo'
const DRIVER_OPS: readonly DriverOp[] = ['start', 'pause', 'go', 'finish', 'yes', 'drop']
const REQUEST_STATES: readonly RequestState[] = ['new', 'card', 'declined']
const TODO_OPS: readonly TodoAction['op'][] = ['add', 'tick', 'move']

/**
 * The hub's API, in memory: every GET answers invented data shaped like the real server's (src/api/types.ts), every
 * POST changes that data, and new agent tabs appear in the terminal stand-in. Nothing leaves the browser.
 */
export class DemoServer {
  private readonly folderPlugins: Plugin[] = []
  readonly now: number
  private readonly cards: DemoCard[]
  private todo: TodoList
  private requests: AgentRequest[]
  private drivers: Driver[]
  private readonly terminal: DemoTerminal
  private readonly onCard: NonNullable<HubState['on_card']>
  private seen: number
  private nextTab = 10
  private folder = 0
  private readonly spawned = new Set<(tab: DemoTab) => void>()

  constructor(
    now: number,
    private readonly base: string,
    /** Drivers are off unless asked for; then the state names none and their routes answer 404. */
    private readonly has: { drivers: boolean } = { drivers: false },
  ) {
    this.now = now
    this.seen = now
    this.cards = backlogCards(now)
    this.todo = structuredClone(TODO)
    this.requests = demoRequests(now)
    const working = this.cards.filter((c) => c.status === 'In Progress' && !c.waiting)
    const review = this.cards.find((c) => c.waiting)
    this.terminal = startTerminal(working, review)
    const [a, b, c] = working
    this.onCard = {}
    if (a) this.onCard[String(a.n)] = [{ account: 'ember', kind: 'work', at: stampOf(now - 26 * MINUTE), tab: '2' }]
    if (b) this.onCard[String(b.n)] = [{ account: 'tide', kind: 'work', at: stampOf(now - 18 * MINUTE), tab: '3' }]
    this.drivers = [
      ...(c ? [this.driver(c.n, 'running', 'nova', 3, 7, true)] : []),
      this.driver(this.cards.find((x) => x.status === 'Blocked')?.n ?? 1, 'paused', 'tide', 2, 5, false),
      this.driver(this.cards.filter((x) => !x.open).at(-1)?.n ?? 2, 'done', 'ember', 6, 6, false),
    ]
  }

  private driver(n: number, state: Driver['state'], slot: string, done: number, total: number, ask: boolean): Driver {
    const card = String(n)
    return {
      card,
      id: `TASK-${card}`,
      state,
      jobs: { done, total },
      account: { slot },
      pause:
        state === 'paused' ? { at: stampOf(this.now - 50 * MINUTE), why: 'waiting on the API rate-limit fix' } : null,
      decisions: ask
        ? [
            {
              card,
              kind: 'full_live',
              job: 'j4',
              at: stampOf(this.now - 7 * MINUTE),
              text: 'Job 4 wants the full end-to-end suite (about 25 minutes). May it run?',
            },
          ]
        : [],
    }
  }

  /** The bridge the stand-in plug-in pages read (see bridge.ts). */
  bridge(): DemoBridge {
    return {
      terminal: () => this.terminal,
      onSpawn: (fn) => {
        this.spawned.add(fn)
        return () => this.spawned.delete(fn)
      },
      board: () =>
        this.cards.map((c): BoardCard => ({
          n: c.n,
          title: c.title,
          status: c.status,
          label: c.label,
          waiting: c.waiting,
        })),
    }
  }

  /** One request. `path` may carry a query; `body` is the parsed JSON of a POST. */
  handle(method: string, path: string, body: unknown): Reply {
    const url = new URL(path, 'http://demo.invalid')
    const route = `${method} ${url.pathname}`
    switch (route) {
      case 'GET /api/state':
        return ok(this.state())
      case 'GET /api/plugins':
        return ok(this.plugins())
      case 'GET /api/launch': {
        const card = url.searchParams.get('card')
        return ok(card ? this.draft(Number(card), url.searchParams.get('kind')) : this.launchOptions())
      }
      case 'GET /api/backlog':
        return ok(backlogAnswer(this.cards, this.now))
      case 'GET /api/board':
        return ok({ url: new URL('demo/board.html', this.base).href, running: true, error: null })
      case 'GET /api/todo':
        return ok(this.todo)
      case 'GET /api/costs':
        return ok(this.costs())
      case 'GET /api/agent-stats':
        return ok(demoStats(this.now, Number(url.searchParams.get('days')) || 7))
      case 'GET /api/tests':
        return ok({ runs: demoTests(this.now, Date.now(), this.base) } satisfies TestsAnswer)
      case 'GET /api/requests':
        return this.requestList()
      case 'GET /api/drivers':
        if (!this.has.drivers) return fail(404, DRIVERS_OFF)
        return ok({ drivers: this.drivers } satisfies DriversAnswer)
      case 'GET /api/check':
        return ok(this.check())
      case 'POST /api/todo':
        return this.todoAction(body)
      case 'POST /api/requests':
        return this.requestChange(body)
      case 'POST /api/launch':
        return this.launch(body)
      case 'POST /api/login':
        return this.login(body)
      case 'POST /api/driver':
        if (!this.has.drivers) return fail(404, DRIVERS_OFF)
        return this.driverAction(body)
      case 'POST /api/refresh-usage':
        this.seen = Date.now()
        return ok({ failed: {} } satisfies RefreshUsageResult)
      case 'POST /api/pick-folder':
        this.folder = (this.folder + 1) % FOLDERS.length
        return ok({ folder: FOLDERS[this.folder] ?? null } satisfies PickFolderResult)
      case 'POST /api/trace':
        return ok({})
      default:
        return fail(404, `no such route in the demo: ${route}`)
    }
  }

  state(): HubState {
    const slots = accountSlots(this.now).map((s) => ({ ...s, seen: new Date(this.seen - 60_000).toISOString() }))
    const tiles = backlogAnswer(this.cards, this.now).tiles
    return {
      now: new Date().toISOString(),
      recommended: { id: RECOMMENDED },
      accounts: { slots, everyday: EVERYDAY },
      ...(this.has.drivers && {
        drivers: this.drivers.map((d) => ({
          card: d.card,
          id: d.id,
          state: d.state,
          account: d.account,
          decisions: d.decisions.length,
        })),
      }),
      backlog: { tiles },
      todo_now: this.todo.parts.find((p) => p.name === 'Now')?.items ?? [],
      on_card: this.onCard,
    }
  }

  /** The demo has no server that could fail: its check is always fine. */
  private check(): CheckAnswer {
    return {
      ok: true,
      reasons: [],
      at: Date.now() / 1000,
      every: 5,
      pages: 1,
      frames: 1,
      renderer: { pid: 4242, ws: 180, private: 210, limit: 700 },
    }
  }

  private plugins(): PluginsAnswer {
    const terminal: Plugin = {
      id: 'agent-terminals',
      name: 'Agent terminals',
      running: true,
      page: new URL('demo/terminal.html', this.base).href,
      place: 'agents',
      uses: TERMINAL_USES,
      gives: TERMINAL_GIVES,
    }
    return { plugins: [terminal, ...this.folderPlugins] }
  }

  /** A plug-in read from its folder under the build base: its manifest, with the page's address made absolute. */
  addPlugin(folder: string, manifest: PluginManifest) {
    const page = new URL(manifest.page, new URL(folder, this.base)).href
    this.folderPlugins.push({ ...manifest, running: true, page })
  }

  private launchAccounts() {
    return ACCOUNTS.map((a) => ({ id: a.id, label: a.label, startable: true }))
  }

  private launchOptions(): LaunchOptions {
    return {
      folder: FOLDERS[0],
      profile: 'worker',
      profiles: PROFILES,
      account: RECOMMENDED,
      accounts: this.launchAccounts(),
    }
  }

  private draft(n: number, kind: string | null): SheetDraft {
    const c = this.cards.find((x) => x.n === n)
    if (!c) return { ...this.launchOptions(), sheet_error: `there is no card ${String(n)} in the demo backlog` }
    const k: SheetKind = kind === 'review' ? 'review' : kind === 'continue' ? 'continue' : 'work'
    const message =
      k === 'review'
        ? `Review TASK-${String(n)} against its card. Run the tests yourself and say MERGE or CHANGES.`
        : `Work on TASK-${String(n)}. Read the card first; tick its checks as they pass; ask for a review when done.`
    return {
      ...this.launchOptions(),
      title: c.title,
      card: n,
      card_id: c.id,
      card_status: c.status,
      kind: k,
      handoff: null,
      message,
      on_card: this.onCard[String(n)] ?? [],
    }
  }

  private costs(): Costs {
    // the server's first scan takes a moment: the page shows "counting" until it answers
    if (Date.now() - this.now < 1500) return {}
    const busy = Object.keys(this.onCard).map(Number)
    return {
      note: 'API-equivalent',
      accounts: SPEND,
      cards: busy.map((card, i) => ({
        card,
        id: `TASK-${String(card)}`,
        usd: 24.6 - i * 7,
        usd_week: 11.2 - i * 3,
        sessions: 4 - i,
      })),
    }
  }

  private spawn(tab: Omit<DemoTab, 'id'>): string {
    const id = String(this.nextTab++)
    const full = { ...tab, id }
    this.terminal.tabs.push(full)
    for (const fn of this.spawned) fn(full)
    return id
  }

  private launch(body: unknown): Reply {
    if (!isRecord(body)) return fail(400, 'expected a JSON object')
    const asked = str(body, 'account')
    const account = asked && ACCOUNTS.some((a) => a.id === asked) ? asked : RECOMMENDED
    const cardNo = cardField(body)
    const card = cardNo == null ? undefined : this.cards.find((c) => String(c.n) === cardNo)
    const kind = oneOf(body, 'kind', SHEET_KINDS)
    const profile = str(body, 'profile')
    const name = card ? (kind === 'review' ? `Review TASK-${String(card.n)}` : cardName(card)) : 'New agent'
    const lines = card
      ? kind === 'review'
        ? reviewScript(card)
        : workScript(card)
      : newAgentScript(str(body, 'folder') ?? FOLDERS[0] ?? '.', profile ?? 'worker')
    const reviewCard = kind === 'review' ? undefined : card?.n
    const tab = this.spawn({ name, account, parent: '', alive: true, lines, ...(reviewCard && { reviewCard }) })
    if (card) {
      const list = (this.onCard[String(card.n)] ??= [])
      list.unshift({ account, kind: kind ?? 'work', at: stampOf(Date.now()), tab })
    }
    return ok({ ok: true, tab, name, account, profile } satisfies LaunchResult)
  }

  private login(body: unknown): Reply {
    const id = isRecord(body) ? body.account : undefined
    const a = ACCOUNTS.find((x) => x.id === id)
    if (!a) return fail(400, 'unknown account')
    const tab = this.spawn({
      name: `log in ${a.label}`,
      account: a.id,
      parent: '',
      alive: true,
      lines: loginScript(a.label),
    })
    return ok({
      ok: true,
      tab,
      name: `log in ${a.label}`,
      account: a.id,
      email: `${a.id}@example.com`,
    } satisfies LoginResult)
  }

  private driverAction(body: unknown): Reply {
    if (!isRecord(body)) return fail(400, 'expected a JSON object')
    const card = cardField(body) ?? ''
    const op = oneOf(body, 'op', DRIVER_OPS)
    if (!op) return fail(400, 'no op')
    const account = str(body, 'account')
    if (op === 'start') {
      if (this.drivers.some((d) => d.card === card && d.state !== 'done')) return fail(409, `TASK-${card} has a driver`)
      this.drivers.unshift(this.driver(Number(card), 'running', account ?? RECOMMENDED, 0, 4, false))
      return ok({ ok: true, op, card, id: `TASK-${card}`, account } satisfies DriverResult)
    }
    const d = this.drivers.find((x) => x.card === card)
    if (!d) return fail(404, `no driver on TASK-${card}`)
    if (op === 'pause') {
      const why = str(body, 'why')
      if (!why) return fail(400, 'a pause needs a reason')
      d.state = 'paused'
      d.pause = { at: stampOf(Date.now()), why }
    } else if (op === 'go') {
      d.state = 'running'
      d.pause = null
    } else if (op === 'finish') {
      d.state = 'finishing'
    } else {
      // yes / drop answer a decision
      const job = str(body, 'job')
      d.decisions = d.decisions.filter((x) => x.job !== job)
    }
    return ok({ ok: true, op, card, id: d.id, output: `${op}: done` } satisfies DriverResult)
  }

  private requestList(): Reply {
    return ok({ requests: this.requests, skipped: demoSkipped(this.now) } satisfies RequestsAnswer)
  }

  private requestChange(body: unknown): Reply {
    if (!isRecord(body)) return fail(400, 'expected a JSON object')
    const id = str(body, 'id')
    if ('same' in body) return this.requestSame(id, str(body, 'same'))
    const r = this.requests.find((x) => x.id === id)
    const state = oneOf(body, 'state', REQUEST_STATES)
    if (!r || !state) return fail(400, 'no such request or state')
    const card = state === 'card' ? this.cards.find((c) => c.id === str(body, 'card')?.toUpperCase()) : undefined
    if (state === 'card' && !card) return fail(400, `no card ${str(body, 'card') ?? ''} in the demo backlog`)
    const why = state === 'declined' ? (str(body, 'why') ?? '') : ''
    this.requests = this.requests.map((x) => (x === r ? { ...r, state, card: card?.id ?? null, why } : x))
    return this.requestList()
  }

  /** Two requests become one, or (no `into`) one that was joined stands by itself again. */
  private requestSame(id: string | undefined, into: string | undefined): Reply {
    const whole = (r: AgentRequest, asks: AgentRequest['asks'], joined: AgentRequest['joined']): AgentRequest => {
      const sorted = [...asks].sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
      return { ...r, asks: sorted, joined, count: sorted.length, last: sorted.at(-1)?.at ?? null }
    }
    const from = this.requests.find((x) => x.id === id)
    const to = this.requests.find((x) => x.id === into)
    const holder = this.requests.find((x) => x.joined.some((j) => j.id === id))
    if (into && from && to && from !== to) {
      const one = whole(
        to,
        [...to.asks, ...from.asks],
        [...to.joined, { id: from.id, text: from.text }, ...from.joined],
      )
      this.requests = this.requests.filter((x) => x !== from).map((x) => (x === to ? one : x))
    } else if (!into && holder) {
      const own = holder.joined.find((j) => j.id === id)
      const rest = whole(
        holder,
        holder.asks.filter((a) => a.id !== id),
        holder.joined.filter((j) => j.id !== id),
      )
      const back = whole(
        { ...holder, id: own?.id ?? '', text: own?.text ?? '', state: 'new', card: null, why: '' },
        holder.asks.filter((a) => a.id === id),
        [],
      )
      this.requests = [...this.requests.map((x) => (x === holder ? rest : x)), back]
    } else {
      return fail(400, 'no such request')
    }
    return this.requestList()
  }

  private todoAction(body: unknown): Reply {
    if (!isRecord(body)) return fail(400, 'expected a JSON object')
    const op = oneOf(body, 'op', TODO_OPS)
    const said = str(body, 'text')
    const part = this.todo.parts.find((p) => p.name === str(body, 'part'))
    if (!part) return fail(400, 'unknown part')
    if (op === 'add') {
      const text = (said ?? '').trim()
      if (!text || text.includes('\n')) return fail(400, 'text must be one non-empty line')
      const m = /^(.*\S) #([^\s#]+)$/.exec(text)
      part.items.unshift({ text: m?.[1] ?? text, done: false, topic: m?.[2] ?? null })
      return ok(this.todo)
    }
    const i = int(body, 'index') ?? -1
    const item = part.items[i]
    if (!item) return fail(400, 'no such item')
    if (said != null && said !== item.text) {
      return fail(409, 'the list changed since the page read it; it is reloaded, try again')
    }
    if (op === 'tick') {
      item.done = !item.done
    } else if (op === 'move') {
      const dest = this.todo.parts.find((p) => p.name === str(body, 'to'))
      if (!dest) return fail(400, 'unknown target part')
      if (dest !== part) dest.items.unshift(...part.items.splice(i, 1))
    } else {
      return fail(400, 'unknown op')
    }
    return ok(this.todo)
  }
}

/** When the demo started, for the header and the tests. */
export const startedAt = (server: DemoServer): string => isoAt(server.now, 0)
