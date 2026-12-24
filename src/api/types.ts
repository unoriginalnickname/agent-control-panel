/**
 * The hub server's JSON API, as the page uses it. server.py (and the modules it calls: launch.py, backlog.py,
 * board.py, costs.py, drivers.py, sessions.py) is the source of truth; these types describe what it answers.
 * Fields the page never reads are left out, so a server-side addition never breaks the build.
 */

/** The colour words the stylesheet knows (`.status.ok`, `.tag.alarm`, ...). */
export type Tone = 'ok' | 'warn' | 'alarm' | 'mut' | 'accent'

// ---------------------------------------------------------------------------------------------------------------
// Accounts (GET /api/state -> accounts.slots, GET /api/accounts)
// ---------------------------------------------------------------------------------------------------------------

/** One usage window (5 hours or 7 days): percent left and when it resets. */
export interface UsageWindow {
  left: number | null
  reset_passed?: boolean
  resets_at?: string | null
}

/** An advice value is either plain text or `{ text }` with extra fields the page does not use. */
export type Advice = string | { text: string }

/** `login_state` is `'ok'` for a usable login; anything else is the problem in words (or `'REFUSED'`). */
export type LoginState = 'ok' | 'REFUSED' | (string & {})

/** `state` of a slot: how far its plan and usage have come. */
export type SlotState = 'fresh' | 'active' | 'ending' | 'lapsed' | (string & {})

export interface AccountSlot {
  id: string
  label?: string
  tag?: string
  /** The account's own colour (`#rrggbb`) from accounts.json. */
  colour?: string
  email?: string
  plan_ends?: string | null
  plan_days_left?: number | null
  login_state: LoginState
  /** When the usage numbers were last read (ISO time). */
  seen?: string | null
  stale?: boolean
  five?: UsageWindow | null
  week?: UsageWindow | null
  alarms?: string[]
  grey?: boolean
  next_chance?: string | null
  last_chance?: Advice | null
  advice?: Advice | null
  burn_next?: Advice | null
  state?: SlotState
}

export interface AccountsStatus {
  slots: AccountSlot[]
  /** The slot id whose login is the everyday one (a tab with account `''` runs on it). */
  everyday?: string | null
}

// ---------------------------------------------------------------------------------------------------------------
// GET /api/state
// ---------------------------------------------------------------------------------------------------------------

export interface BacklogTiles {
  cards: number
  open: number
  awaiting_review: number
  blocked: number
  in_progress: number
  on_hold: number
  checks_ticked_pct: number | null
}

/** Where a driver runs: a slot, or the everyday login (`slot: null`). */
export interface DriverAccount {
  slot: string | null
  label?: string
  everyday?: boolean
}

export type DriverState = 'running' | 'paused' | 'finishing' | 'idle' | 'done'

/** A driver as /api/state lists it (decisions only counted). */
export interface DriverSummary {
  card: string
  /** The card as the server names it (`'TASK-12'`); the page writes no prefix of its own. */
  id: string
  state: DriverState
  account?: DriverAccount | null
  decisions: number
}

/** An agent session working on a card. */
export interface CardSession {
  account: string | null
  label?: string | null
  at?: string | null
  kind?: string | null
  tab?: string | null
}

export interface HubState {
  now?: string
  recommended: { id: string } | null
  accounts?: AccountsStatus
  /** Left out by a server that has no drivers (or has them off): the page then shows nothing of them. */
  drivers?: DriverSummary[]
  /** `tiles`: the first board's numbers; `other`: the second board's counts. */
  backlog?: {
    tiles?: Partial<BacklogTiles>
    other?: { open?: number; awaiting_review?: number; blocked?: number } | null
  }
  todo_now?: TodoItem[]
  /** `{ card number: sessions on it, newest first }` */
  on_card?: Record<string, CardSession[]>
}

// ---------------------------------------------------------------------------------------------------------------
// GET /api/launch (the New agent defaults, and with ?card=&kind= the Start sheet's draft)
// ---------------------------------------------------------------------------------------------------------------

export interface Profile {
  id: string
  label: string
  about?: string
}

export interface LaunchAccount {
  id: string
  label: string
  startable: boolean
  reason?: string | null
}

export interface LaunchOptions {
  folder?: string
  profile?: string
  profiles: Profile[]
  account: string | null
  accounts: LaunchAccount[]
  error?: string | null
}

export type SheetKind = 'work' | 'review' | 'continue'

/** What a Start sheet is opened with (from a plug-in's `sheet` message). */
export interface SheetRequest {
  card?: number | string | null
  kind?: SheetKind | null
  handoff?: string | null
}

export interface SheetDraft extends LaunchOptions {
  title?: string
  /** The first board's number, or another board's id (`'DEV-8'`). */
  card?: number | string | null
  /** The card as the server names it. */
  card_id?: string | null
  card_status?: string | null
  kind?: SheetKind | null
  handoff?: string | null
  message?: string
  on_card?: CardSession[]
  sheet_error?: string | null
}

// ---------------------------------------------------------------------------------------------------------------
// POST answers
// ---------------------------------------------------------------------------------------------------------------

export interface LaunchRequest {
  folder: string
  profile: string
  account: string
  card?: number | string | null
  kind?: SheetKind | null
  handoff?: string | null
  message?: string
}

export interface LaunchResult {
  ok: true
  tab: string
  name: string
  account: string
  profile?: string
}

export interface LoginResult {
  ok: true
  tab: string
  name: string
  account: string
  email?: string
}

export type DriverOp = 'start' | 'pause' | 'go' | 'finish' | 'yes' | 'drop'

export interface DriverRequest {
  card: string | number
  op: DriverOp
  job?: string
  why?: string
  account?: string
}

export interface DriverResult {
  ok: true
  op: DriverOp
  card: string
  id: string
  output?: string
  account?: string
}

export interface PickFolderResult {
  folder: string | null
  busy?: boolean
}

export interface RefreshUsageResult {
  /** `{ slot id: why it gave no numbers }` */
  failed: Record<string, string>
}

// ---------------------------------------------------------------------------------------------------------------
// GET /api/drivers
// ---------------------------------------------------------------------------------------------------------------

export type DecisionKind = 'full_live' | 'parked' | (string & {})

export interface DriverDecision {
  card: string
  kind: DecisionKind
  text: string
  at?: string | null
  job?: string | null
}

export interface DriverJobs {
  done: number
  total: number
}

export interface Driver {
  card: string
  id: string
  state: DriverState
  pause: { at: string; why: string; by?: string } | null
  jobs: DriverJobs
  account: DriverAccount | null
  decisions: DriverDecision[]
}

export interface DriversAnswer {
  drivers: Driver[]
}

// ---------------------------------------------------------------------------------------------------------------
// GET /api/backlog, /api/board
// ---------------------------------------------------------------------------------------------------------------

export interface CardRow {
  n: number
  id: string
  title: string
  status: string
  updated: string
}

/** One card as the galaxy and the sky draw it. */
export interface BacklogCard {
  n: number
  id: string
  status: string
  open: boolean
  waiting: boolean
  title: string
  /** The day it was finished (`YYYY-MM-DD`), or null while open. */
  closed: string | null
  checks?: number
}

export interface Backlog {
  tiles: BacklogTiles
  open_by_day: { day: string; open: number }[]
  trend: { day: string; created: number; closed: number }[]
  by_status: { status: string; n: number }[]
  by_label: { label: string; n: number }[]
  untouched: CardRow[]
  cards: BacklogCard[]
}

export interface BoardStatus {
  /** With more than one board: what the switch calls this one. */
  name?: string
  /** The other boards. */
  more?: BoardStatus[]
  url: string
  running: boolean
  error: string | null
}

// ---------------------------------------------------------------------------------------------------------------
// GET/POST /api/todo
// ---------------------------------------------------------------------------------------------------------------

export interface TodoItem {
  text: string
  done: boolean
  topic: string | null
}

export interface TodoPart {
  name: string
  items: TodoItem[]
}

export interface TodoList {
  parts: TodoPart[]
}

export type TodoAction =
  | { op: 'add'; part: string; text: string }
  | { op: 'tick'; part: string; index: number; text: string }
  | { op: 'move'; part: string; index: number; text: string; to: string }

// ---------------------------------------------------------------------------------------------------------------
// GET /api/costs (API-equivalent spend from the transcripts)
// ---------------------------------------------------------------------------------------------------------------

export interface AccountSpend {
  usd_today: number
  usd_week: number
  usd_all: number
}

export interface CardSpend {
  id: string
  card: number
  usd: number
  usd_week: number
  sessions: number
}

export interface Costs {
  error?: string | null
  note?: string
  /** Missing until the server's first scan is done. */
  accounts?: Record<string, AccountSpend>
  cards?: CardSpend[]
}

// ---------------------------------------------------------------------------------------------------------------
// GET /api/agent-stats?days=N (raw numbers per agent run, from the same transcripts as the costs)
// ---------------------------------------------------------------------------------------------------------------

export interface Compaction {
  at: string | null
  trigger: 'auto' | 'manual'
  before: number | null
  after: number | null
  /** Turns since the compaction before it (the first one: since the start). */
  turns: number
}

export interface TokenSums {
  input: number
  output: number
  cache_write: number
  cache_read: number
}

export interface AgentRun extends TokenSums {
  /** Which row this is: no two runs share it (ids can). */
  key: string
  id: string
  name: string | null
  folder: string
  card: string | null
  kind: string
  account: string | null
  model: string | null
  effort: string | null
  start: string | null
  end: string | null
  last: string | null
  state: string
  auto: number
  manual: number
  compactions: Compaction[]
  thrash: number
  /** Three or more automatic compactions, or a thrashing stop. */
  warn: boolean
  ctx_start: number | null
  ctx_max: number | null
  usd: number | null
  turns: number
  tool_calls: number
  tools: Record<string, number>
  failed: number
  refused: number
  /** The largest tool result, in characters. */
  biggest: number | null
  big: { chars: number; tool: string }[]
}

export interface AgentTotal extends TokenSums {
  key: string
  runs: number
  warned: number
  auto: number
  manual: number
  thrash: number
  turns: number
  tool_calls: number
  failed: number
  refused: number
  usd: number
}

export interface AgentDay extends TokenSums {
  key: string
  runs: number
  auto: number
  manual: number
  usd: number | null
}

export interface AgentStats {
  error?: string | null
  /** How many days this answer covers. */
  days?: number
  /** Missing (with the lists below) until the server's first scan is done. */
  runs?: AgentRun[]
  by_card?: AgentTotal[]
  by_model?: AgentTotal[]
  by_day?: AgentDay[]
}

// ---------------------------------------------------------------------------------------------------------------
// GET and POST /api/requests: what agents asked for
// ---------------------------------------------------------------------------------------------------------------

/** `new` = not answered yet, `card` = a card was made for it. */
export type RequestState = 'new' | 'card' | 'declined'

/** One agent asking for something, in its own words. */
export interface RequestAsk {
  /** The request these words belong to: another one than the row's when the two were joined. */
  id: string
  text: string
  /** The agent's tab name; null for a card note, which does not name its writer. */
  agent: string | null
  card: string | null
  at: string | null
  source: string | null
}

export interface AgentRequest {
  id: string
  text: string
  state: RequestState
  /** The card that was made for it. */
  card: string | null
  /** Why it was declined, when somebody said so. */
  why: string
  /** How many asked for the same. */
  count: number
  asks: RequestAsk[]
  /** When it was asked for last. */
  last: string | null
  /** Requests in other words that were joined to this one. */
  joined: { id: string; text: string }[]
}

/** A line in the form of a request that is none, with why: a quote, an answer that there is none, ... */
export interface SkippedLine {
  text: string
  why: string
  agent: string | null
  card: string | null
  at: string | null
}

export interface RequestsAnswer {
  /** Null when the server could not read its list. */
  requests: AgentRequest[] | null
  skipped?: SkippedLine[]
  error?: string | null
}

/** An answer to a request, or which other one it is the same as (null = not the same after all). */
export type RequestChange =
  { id: string; state: RequestState; card?: string; why?: string } | { id: string; same: string | null }

// ---------------------------------------------------------------------------------------------------------------
// GET /api/tests
// ---------------------------------------------------------------------------------------------------------------

/** One run of tests, as the server's record of runs has it. */
export interface TestRun {
  id: string
  /** What ran, in words. */
  name: string
  /** The card whose work was tested (`'TASK-7'`), with its title; null and '' when it cannot be told. */
  card: string | null
  title: string
  /** `stopped`: it ended without a result. */
  result: 'running' | 'pass' | 'fail' | 'stopped'
  /** When it started (ISO), and how long it took (null while it runs or when it was stopped). */
  at: string
  seconds: number | null
  /** The first thing that failed, in words; '' when nothing did. */
  fail: string
  /** This kind of run makes a page with pictures. */
  pictures: boolean
  /** That page (absolute URL); null while there is none. It renews itself while the run goes. */
  page: string | null
}

/** The newest runs, the newest start first. */
export interface TestsAnswer {
  runs: TestRun[]
}

// ---------------------------------------------------------------------------------------------------------------
// GET /api/plugins
// ---------------------------------------------------------------------------------------------------------------

/** A plug-in manifest as the server reports it, with whether its page answers now. */
export interface Plugin {
  id: string
  name: string
  running: boolean
  /** The page to frame (absolute URL); a plug-in without one has no tab of its own. */
  page?: string | null
  start?: string | null
  why?: string | null
  error?: string | null
  /** `'agents'` makes it the Agents tab's workspace. */
  place?: string | null
  /** Messages the page wants from the hub. */
  uses?: string[]
  /** Messages the hub accepts from the page. */
  gives?: string[]
}

export interface PluginsAnswer {
  plugins: Plugin[]
}

// ---------------------------------------------------------------------------------------------------------------
// GET /api/check
// ---------------------------------------------------------------------------------------------------------------

/** The server's always-on check of itself and of the terminal. */
export interface CheckAnswer {
  ok: boolean
  /** What is wrong, in words; empty when `ok`. */
  reasons: string[]
  /** The last finished check (epoch seconds), or null when there was none. */
  at: number | null
  /** Seconds between checks. */
  every: number
  /** Open pages of this panel, and how many of their frames are a terminal. */
  pages: number
  frames: number
  /** The browser process that draws the terminal, in MB; null when there is none to measure. */
  renderer: { pid: number; ws: number; private: number; limit: number } | null
}
