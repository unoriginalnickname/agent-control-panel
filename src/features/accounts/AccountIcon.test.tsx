import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { accounts, renderWithAccounts } from '../../../test/accounts'
import { look } from '../../../test/fixtures'
import { AccountCaption, AccountFacts, AccountIcon } from './AccountIcon'
import {
  DIM,
  ICON_THEMES,
  iconSvg,
  LOW,
  savedIconTheme,
  saveIconTheme,
  type Drawing,
  type IconTheme,
} from './iconThemes'
import { signalOf } from './accountSignal'

const THEMES = Object.keys(ICON_THEMES) as IconTheme[]

const svg = (theme: IconTheme, over: Parameters<typeof look>[0] = {}, size = 60) => {
  const account = look(over)
  const d: Drawing = {
    signal: signalOf(account, 20),
    hex: account.hex,
    program: account.program,
    number: account.number,
    size,
    uid: 'i1',
  }
  const el = document.createElement('div')
  el.innerHTML = iconSvg(theme, d)
  return el
}

const waiting = { five: 0, week: 44, hold: { kind: 'wait' as const, word: 'Back 17:10' } }

describe.each(THEMES)('the %s theme', (theme) => {
  it('draws an account that can be used in its colour, with both amounts', () => {
    const el = svg(theme)
    expect(el.querySelector('[data-sign]')).toBeNull()
    expect(el.innerHTML).toContain('#a885f5')
    if (theme !== 'eclipse') {
      expect(el.querySelector('[data-left="five"]')).not.toBeNull()
      expect(el.querySelector('[data-left="week"]')).not.toBeNull()
    }
  })

  it('never draws a waiting account as usable, also with its week half full', () => {
    const el = svg(theme, waiting)
    expect(el.querySelector('[data-sign="wait"]')).not.toBeNull()
    // no light of the account's own colour around it
    expect(el.querySelector('circle[r="73"]')).toBeNull()
    expect(el.querySelector('.breathe')).toBeNull()
  })

  it.each([
    ['unknown', { five: null }],
    ['login', { five: null, week: null, hold: { kind: 'login' as const, word: 'Log in' } }],
    ['stopped', { hold: { kind: 'stopped' as const, word: 'Renew' } }],
  ])('draws %s with its own sign', (kind, over) => {
    expect(svg(theme, over).querySelector(`[data-sign="${kind}"]`)).not.toBeNull()
  })

  it('tells Claude from Codex and shows the account number', () => {
    for (const program of ['claude', 'codex'] as const) {
      const el = svg(theme, { program, number: '3' })
      expect(el.querySelector(`[data-mark="${program}"]`)).not.toBeNull()
      expect(el.querySelector('[data-number]')?.textContent).toBe('3')
    }
  })

  it('draws a small moon with fewer parts', () => {
    const moon = svg(theme, {}, 14)
    expect(moon.querySelector('[data-number]')).toBeNull()
    expect(moon.querySelector('[data-mark]')).toBeNull()
  })

  it('takes nothing but a colour from the account', () => {
    const el = svg(theme, { hex: '"><script>x</script>' })
    expect(el.querySelector('script')).toBeNull()
    expect(el.innerHTML).toContain(DIM)
  })
})

describe('Split halo', () => {
  it('turns only the low half amber', () => {
    const el = svg('halo', { week: 5 })
    expect(el.querySelector('[data-left="week"]')?.getAttribute('stroke')).toBe(LOW)
    expect(el.querySelector('[data-left="five"]')?.getAttribute('stroke')).toBe('#a885f5')
  })
  it('keeps the grey amounts of a waiting account readable: the empty half has none', () => {
    const el = svg('halo', waiting)
    expect(el.querySelector('[data-left="five"]')).toBeNull()
    expect(el.querySelector('[data-left="week"]')?.getAttribute('stroke')).toBe(DIM)
  })
})

describe('AccountIcon on the page', () => {
  it('says its whole fact and draws the chosen theme', () => {
    renderWithAccounts(<AccountIcon account={look(waiting)} size={30} titled />, accounts({ iconTheme: 'cells' }))
    const icon = screen.getByRole('img', { name: 'Aurora: Back 17:10. 5 hours 0% left, week 44% left' })
    expect(icon).toHaveAttribute('data-icons', 'cells')
    expect(icon).toHaveAttribute('data-state', 'wait')
    expect(icon).toHaveAttribute('title')
  })

  it('is an empty circle without an account', () => {
    renderWithAccounts(<AccountIcon account={undefined} size={30} />)
    expect(screen.getByLabelText('no account')).toBeInTheDocument()
  })

  it('puts the logo beside an icon that does not show it, and only there', () => {
    const facts = (over: Parameters<typeof look>[0], size = 30) =>
      renderWithAccounts(<AccountFacts account={look(over)} size={size} tag="A1" />).container
    expect(facts({}).querySelector('.acc-logo')).toBeNull()
    expect(facts(waiting).querySelector('.acc-logo')).not.toBeNull()
    expect(facts({}, 14).querySelector('.acc-logo')).not.toBeNull()
  })

  it('words the caption, with rails only in Eclipse', () => {
    const view = renderWithAccounts(<AccountCaption account={look()} size={60} />)
    expect(screen.getByText('Ready')).toBeInTheDocument()
    expect(view.container.querySelector('.acc-rails')).toBeNull()
    view.unmount()
    const eclipse = renderWithAccounts(
      <AccountCaption account={look()} size={60} />,
      accounts({ iconTheme: 'eclipse' }),
    )
    expect(eclipse.container.querySelector('.acc-rails')).not.toBeNull()
  })
})

describe('the chosen theme', () => {
  it('is Split halo until another is saved; the address wins', () => {
    expect(savedIconTheme('')).toBe('halo')
    saveIconTheme('eclipse')
    expect(savedIconTheme('')).toBe('eclipse')
    expect(savedIconTheme('?icons=cells')).toBe('cells')
    expect(savedIconTheme('?icons=nope')).toBe('eclipse')
  })
})

describe.each(THEMES)('the %s theme on a plan with only a weekly limit', (theme) => {
  it('draws the week and nothing for the 5 hours', () => {
    const el = svg(theme, { program: 'codex', five: 'none', week: 100 })
    expect(el.querySelector('[data-sign]')).toBeNull()
    // the halo's two halves both show the week; the cells have the one bar
    expect(el.querySelectorAll('[data-left="week"]')).toHaveLength(theme === 'halo' ? 2 : theme === 'cells' ? 1 : 0)
    expect(el.querySelector('[data-left="five"]')).toBeNull()
    if (theme === 'eclipse') expect(el.textContent).toContain('100%')
  })
})
