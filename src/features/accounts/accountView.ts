import type { AccountSlot, HubState, Tone } from '../../api/types'
import { adviceText, ago, day, resetText } from '../../lib/fmt'
import { holdOf, type Hold } from './accountSignal'
import type { Program } from './iconThemes'

/** The id of the everyday login's look (a terminal tab whose account is `''`). */
export const EVERYDAY = 'everyday'
/** A slot without its own colour. */
export const DEFAULT_HEX = '#5cc8ff'
/** The everyday login's colour when no slot shares its login. */
export const EVERYDAY_HEX = '#9fdcff'

/** One account slot as the page shows it: state, colour, the one advice line. The server counts; this only words. */
export interface AccountView {
  id: string
  name: string
  tone: Tone
  status: string
  /** Whether this is the recommended account. */
  rec: boolean
  /** The login does not work: nothing can start on it. */
  bad: boolean
  /** Percent left of the 5-hour and the week window; null = unknown. */
  five: number | null
  week: number | null
  /** Why it cannot start now or cannot be told yet (accountSignal.ts); null = its two numbers decide. */
  hold: Hold | null
  program: Program
  canStart: boolean
  readOnly?: boolean
  plan: string
  numbers: string
  fiveSub: string
  weekSub: string
  advice: string | null
  adviceTone: Tone
}

/** An AccountView with the slot's own colour and tag, as the page and its icons use it. */
export interface AccountLook extends AccountView {
  hex: string
  tag: string
  /** The account's number on its icon (A2 is 2); null = it has none. */
  number: string | null
}

const STATUS = {
  bad: ['alarm', 'login unknown'],
  lapsed: ['alarm', 'Plan ended'],
  grey: ['mut', 'Cooling'],
  rec: ['ok', 'Recommended'],
  ending: ['warn', 'Ending'],
  fresh: ['accent', 'Fresh'],
  active: ['accent', 'Active'],
} as const satisfies Record<string, readonly [Tone, string]>

function statusOf(s: AccountSlot, bad: boolean, rec: boolean): readonly [Tone, string] {
  if (s.checking && bad) return ['mut', 'Checking']
  if (bad && s.read_only) return ['alarm', 'Unavailable']
  if (bad) return [STATUS.bad[0], s.login_state || STATUS.bad[1]]
  if (s.state === 'lapsed') return STATUS.lapsed
  if (s.grey) return STATUS.grey
  if (rec) return STATUS.rec
  if (s.state === 'ending') return STATUS.ending
  if (s.state === 'fresh') return STATUS.fresh
  return STATUS.active
}

function adviceOf(s: AccountSlot): [string | null, Tone] {
  if (s.read_only && s.login_state !== 'ok') return [null, 'mut']
  if (s.alarms?.length) return [s.alarms.join('; '), 'alarm']
  if (s.state === 'lapsed') return ['Plan ended', 'alarm']
  if (s.burn_next) return [adviceText(s.burn_next), 'warn']
  if (s.advice) return [adviceText(s.advice), 'warn']
  if (s.last_chance) return [adviceText(s.last_chance), 'mut']
  return [null, 'mut']
}

function planText(s: AccountSlot): string {
  if (s.plan_label) return s.plan_label
  if (!s.plan_ends) return 'No plan end in accounts.json'
  const days = s.plan_days_left
  let when = ''
  if (days != null) {
    if (days < 0) when = `, ${-days} days ago`
    else if (days === 0) when = ', today'
    else when = `, in ${days} day${days === 1 ? '' : 's'}`
  }
  return `Plan ends ${day(s.plan_ends)}${when}`
}

function numbersText(s: AccountSlot, bad: boolean, now: number): string {
  if (s.read_only && bad) return s.login_state
  if (s.login_state === 'REFUSED') return 'No numbers: Claude Code refuses this account'
  if (bad) return 'No numbers: fix the login first'
  if (s.five?.left == null && s.week?.left == null) return 'No numbers yet'
  if (s.seen) return `Updated ${ago(s.seen, now)}${s.stale ? ' (stale)' : ''}`
  return 'No numbers yet'
}

function windowSub(w: AccountSlot['five'], now: number): string {
  if (w?.reset_passed) return 'reset since; full again'
  if (w?.resets_at) return `resets ${resetText(w.resets_at, now)}`
  return 'unknown'
}

export function accountView(s: AccountSlot, recId: string | null | undefined, now: number): AccountView {
  const bad = s.login_state !== 'ok'
  const rec = !bad && s.id === recId
  const [tone, status] = statusOf(s, bad, rec)
  const [advice, adviceTone] = adviceOf(s)
  return {
    id: s.id,
    name: s.label || s.id,
    tone,
    status,
    rec,
    bad: bad && !s.checking,
    five: bad ? null : (s.five?.left ?? null),
    week: bad ? null : (s.week?.left ?? null),
    hold: holdOf(s, now),
    program: s.program === 'codex' ? 'codex' : 'claude',
    readOnly: Boolean(s.read_only),
    canStart: !s.read_only && !bad && s.state !== 'lapsed',
    plan: planText(s),
    numbers: numbersText(s, bad, now),
    fiveSub: windowSub(bad ? null : s.five, now),
    weekSub: windowSub(bad ? null : s.week, now),
    advice,
    adviceTone,
  }
}

/** Every slot of the state as the page shows it. */
export function accountLooks(state: HubState | null | undefined, now: number): AccountLook[] {
  const recId = state?.recommended?.id
  const views = (state?.accounts?.slots ?? []).map((s) => ({
    ...accountView(s, recId, now),
    hex: s.colour || DEFAULT_HEX,
    tag: s.tag || s.id,
  }))
  // the number in the tag (A2), else its place among the accounts of its program (the one Codex account is 1)
  return views.map((v, i) => ({
    ...v,
    number: /\d+/.exec(v.tag)?.[0] ?? String(views.slice(0, i + 1).filter((o) => o.program === v.program).length),
  }))
}

/**
 * A tab started outside the hub runs on the everyday login, which is in no slot (its account is `''`). It still gets
 * an icon: that of the slot with the same login (usage belongs to the login), else a plain one.
 */
export function everydayLook(state: HubState | null | undefined, looks: readonly AccountLook[]): AccountLook {
  const same = looks.find((look) => look.id === state?.accounts?.everyday)
  if (same) return { ...same, name: `${same.name} (everyday login)`, rec: false }
  return {
    id: EVERYDAY,
    name: 'everyday login',
    tag: 'main',
    hex: EVERYDAY_HEX,
    number: null,
    five: null,
    week: null,
    hold: { kind: 'unknown', word: 'Usage unknown' },
    program: 'claude',
    rec: false,
    status: 'Everyday login',
    tone: 'mut',
    bad: false,
    canStart: false,
    plan: '',
    numbers: '',
    fiveSub: 'unknown',
    weekSub: 'unknown',
    advice: null,
    adviceTone: 'mut',
  }
}
