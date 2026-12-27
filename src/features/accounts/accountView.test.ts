import { describe, expect, it } from 'vitest'
import { NOW, slot, state } from '../../../test/fixtures'
import { accountChoice } from './accountChoice'
import { amounts, facts, signalOf } from './accountSignal'
import { accountLooks, accountView, DEFAULT_HEX, EVERYDAY, everydayLook } from './accountView'

describe('accountView status', () => {
  it.each([
    ['a broken login', slot({ login_state: 'expired' }), 'alarm', 'expired'],
    ['a lapsed plan', slot({ state: 'lapsed' }), 'alarm', 'Plan ended'],
    ['a cooling account', slot({ grey: true }), 'mut', 'Cooling'],
    ['an ending plan', slot({ state: 'ending' }), 'warn', 'Ending'],
    ['a fresh account', slot({ state: 'fresh' }), 'accent', 'Fresh'],
    ['anything else', slot(), 'accent', 'Active'],
  ])('%s', (_, s, tone, status) => {
    expect(accountView(s, null, NOW)).toMatchObject({ tone, status })
  })

  it('marks the recommended account, but never one with a broken login', () => {
    expect(accountView(slot(), 'a1', NOW)).toMatchObject({ rec: true, tone: 'ok', status: 'Recommended' })
    expect(accountView(slot({ login_state: 'expired' }), 'a1', NOW).rec).toBe(false)
  })

  it('says login unknown for an empty login state', () => {
    expect(accountView(slot({ login_state: '' }), null, NOW).status).toBe('login unknown')
  })
})

describe('accountView words', () => {
  it('keeps the ended plan in the reason line without a second status', () => {
    expect(accountView(slot({ state: 'lapsed' }), null, NOW).advice).toBe('Plan ended')
  })

  it('takes the label as the name, else the id', () => {
    expect(accountView(slot(), null, NOW).name).toBe('Aurora')
    expect(accountView(slot({ label: '' }), null, NOW).name).toBe('a1')
  })

  it('shows the provider plan and the reason a read-only account has no numbers', () => {
    const s = slot({ read_only: true, plan_label: 'ChatGPT Plus' })
    expect(accountView(s, null, NOW)).toMatchObject({ plan: 'ChatGPT Plus', canStart: false, five: 80 })
    const v = accountView({ ...s, login_state: 'Codex is logged out' }, null, NOW)
    expect(v).toMatchObject({ status: 'Unavailable', numbers: 'Codex is logged out', advice: null })
    expect(accountView({ ...s, checking: true, login_state: 'Checking' }, null, NOW).tone).toBe('mut')
  })

  it('words the plan end', () => {
    const plan = (days: number | null) =>
      accountView(slot({ plan_ends: '2026-04-01', plan_days_left: days }), null, NOW).plan
    expect(plan(3)).toBe('Plan ends 1 Apr, in 3 days')
    expect(plan(1)).toBe('Plan ends 1 Apr, in 1 day')
    expect(plan(0)).toBe('Plan ends 1 Apr, today')
    expect(plan(-2)).toBe('Plan ends 1 Apr, 2 days ago')
    expect(plan(null)).toBe('Plan ends 1 Apr')
    expect(accountView(slot(), null, NOW).plan).toBe('No plan end in accounts.json')
  })

  it('words where the numbers come from', () => {
    expect(accountView(slot(), null, NOW).numbers).toBe('Updated just now')
    expect(accountView(slot({ stale: true }), null, NOW).numbers).toBe('Updated just now (stale)')
    expect(accountView(slot({ five: null, week: null }), null, NOW)).toMatchObject({
      numbers: 'No numbers yet',
      five: null,
      week: null,
    })
    expect(accountView(slot({ login_state: 'WRONG LOGIN' }), null, NOW)).toMatchObject({ five: null, week: null })
    expect(accountView(slot({ seen: null }), null, NOW).numbers).toBe('No numbers yet')
    expect(accountView(slot({ login_state: 'expired' }), null, NOW).numbers).toBe('No numbers: fix the login first')
    expect(accountView(slot({ login_state: 'REFUSED' }), null, NOW).numbers).toBe(
      'No numbers: Claude Code refuses this account',
    )
  })

  it('words each window: left, and when it resets', () => {
    const v = accountView(slot({ week: { left: 10, reset_passed: true } }), null, NOW)
    expect(v.five).toBe(80)
    expect(v.fiveSub).toBe('resets 14:00')
    expect(v.weekSub).toBe('reset since; full again')
    expect(accountView(slot({ five: { left: null } }), null, NOW)).toMatchObject({ five: null, fiveSub: 'unknown' })
  })

  it('gives the one advice line that matters most', () => {
    const advice = (over: Parameters<typeof slot>[0]) => {
      const v = accountView(slot(over), null, NOW)
      return [v.advice, v.adviceTone]
    }
    expect(advice({ alarms: ['a', 'b'], burn_next: 'x' })).toEqual(['a; b', 'alarm'])
    expect(advice({ burn_next: { text: 'burn it' }, advice: 'x' })).toEqual(['burn it', 'warn'])
    expect(advice({ advice: 'swap' })).toEqual(['swap', 'warn'])
    // empty for now is said by the icon's word (Back 13:00), not a second time here
    expect(advice({ grey: true, next_chance: new Date(NOW + 3600_000).toISOString() })).toEqual([null, 'mut'])
    expect(advice({ last_chance: 'last' })).toEqual(['last', 'mut'])
    expect(advice({})).toEqual([null, 'mut'])
  })

  it('cannot start on a broken login or an ended plan', () => {
    expect(accountView(slot(), null, NOW).canStart).toBe(true)
    expect(accountView(slot({ login_state: 'x' }), null, NOW).canStart).toBe(false)
    expect(accountView(slot({ state: 'lapsed' }), null, NOW).canStart).toBe(false)
  })
})

describe('accountLooks', () => {
  it('numbers each account: the digits of its tag, else its place among those of its program', () => {
    const slots = [
      slot({ id: 'a1', tag: 'A2' }),
      slot({ id: 'b', tag: 'TD' }),
      slot({ id: 'codex', tag: 'CX', program: 'codex' }),
    ]
    const looks = accountLooks(state({ accounts: { slots } }), NOW)
    expect(looks.map((v) => [v.program, v.number])).toEqual([
      ['claude', '2'],
      ['claude', '2'],
      ['codex', '1'],
    ])
  })
  it('adds each slot its colour and tag', () => {
    const [v] = accountLooks(state(), NOW)
    expect(v).toMatchObject({ hex: '#a885f5', tag: 'AU', rec: true })
  })
  it('falls back to a default colour and the id as tag', () => {
    const [v] = accountLooks(state({ accounts: { slots: [slot({ colour: '', tag: '' })] } }), NOW)
    expect(v).toMatchObject({ hex: DEFAULT_HEX, tag: 'a1' })
  })
  it('is empty without a state', () => {
    expect(accountLooks(null, NOW)).toEqual([])
  })
})

describe('everydayLook', () => {
  it('borrows the planet of the slot with the same login', () => {
    const st = state({ accounts: { slots: [slot()], everyday: 'a1' } })
    const e = everydayLook(st, accountLooks(st, NOW))
    expect(e).toMatchObject({ id: 'a1', name: 'Aurora (everyday login)', rec: false })
  })
  it('is a plain planet of its own otherwise', () => {
    expect(everydayLook(state(), [])).toMatchObject({ id: EVERYDAY, name: 'everyday login', tag: 'main' })
  })
})

describe('a plan with only a weekly limit (DEV-185)', () => {
  // the server leaves the 5 hour window out
  const weekly = slot({ program: 'codex', read_only: true, five: null, week: { left: 100 } })

  it('is usable, and says nothing about 5 hours anywhere', () => {
    const v = accountView(weekly, null, NOW)
    expect(v).toMatchObject({ five: 'none', week: 100 })
    const look = { ...v, hex: '#a885f5', tag: 'CX', number: '1' }
    const signal = signalOf(look, 20)
    expect(signal).toMatchObject({ kind: 'ready', word: 'Ready' })
    expect(amounts(signal)).toBe('100%')
    expect(facts(signal)).toBe('Ready. week 100% left')
    expect(accountChoice({ ...look, canStart: true }, 20).text).toBe('100% usable (week)')
  })
})
