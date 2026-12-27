/**
 * The three drawings of an account icon (the owner picks one under Settings). A theme only DRAWS a Signal
 * (accountSignal.ts); nothing here decides what an account's state is.
 *   halo     A Split halo (standard): the rim's left half is the 5 hours, the right half the week
 *   cells    B Twin cells: a bar on each side of the account's number
 *   eclipse  C Eclipse: a globe filled to the lower of the two, two thin rails beside its numbers (AccountIcon.tsx)
 * The result is SVG as text, so the same drawing is put into the page (iconSvg) and sent to a plug-in page as a
 * picture (iconPicture). Only numbers and a checked colour go into it.
 */
import { storage } from '../../lib/storage'
import { isLit, usableOf, type Signal } from './accountSignal'

export const ICON_THEMES = {
  halo: 'Split halo',
  cells: 'Twin cells',
  eclipse: 'Eclipse',
} as const

export type IconTheme = keyof typeof ICON_THEMES
export const DEFAULT_ICON_THEME: IconTheme = 'halo'
const KEY = 'hub-icon-theme'

export const isIconTheme = (v: unknown): v is IconTheme => typeof v === 'string' && Object.hasOwn(ICON_THEMES, v)

/** `?icons=<name>` in the address wins (the off-screen shots use it), then the saved choice. */
export function savedIconTheme(search: string = location.search): IconTheme {
  const q = new URLSearchParams(search).get('icons')
  if (isIconTheme(q)) return q
  const t = storage.get(KEY)
  return isIconTheme(t) ? t : DEFAULT_ICON_THEME
}

export const saveIconTheme = (t: IconTheme): void => {
  storage.set(KEY, t)
}

export type Program = 'claude' | 'codex'

export interface Drawing {
  signal: Signal
  /** The account's own colour (`#rrggbb`). */
  hex: string
  program: Program
  /** The account's number (1, 2, ...); null = it has none (the everyday login without a slot). */
  number: string | null
  /** The width it is shown at (px): a small moon (14 or less) is drawn with fewer, thicker parts. */
  size: number
  /** Unique in the page: the names of the gradients. */
  uid: string
}

/** The low halves, bars and rails. */
export const LOW = '#ffbf6a'
/** A half, bar or rail of an account that cannot be used: the amount still reads, without colour. */
export const DIM = '#81899c'
/** At this width and under, an icon is a moon. */
export const TINY = 14

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i

const CLAUDE_MARK =
  'M10.8 1.1 13 .6l.1 7.6 4-6.3 2 1.3-3.4 6.1 6.7-3 .9 2.2-6.9 3.2 7.1 1.4-.5 2.5-7.3-1.5 5.2 5.5-1.9 1.7-5-5.8.8 7.6-2.6.3-.6-7.1-3.6 6.1-2.1-1.3L9.5 15l-7 3.3-.9-2.5 6.8-3.2L.5 11l.6-2.4 7.8 1.6-5.1-5.4 2-1.7 5.5 5.8Z'
const CODEX_CLOUD = 'M6.4 20a5.6 5.6 0 0 1-1.6-11A7.6 7.6 0 0 1 19.3 8a6.2 6.2 0 0 1-1.5 12Z'

/** The program's logo, 24 units wide before `size`. */
export function mark(program: Program, x: number, y: number, size: number, color: string): string {
  const art =
    program === 'codex'
      ? `<path d="${CODEX_CLOUD}" stroke="${color}" fill="none" stroke-width="2.3"/>` +
        `<path d="m7 10 3.2 3L7 16m6 0h4" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<path d="${CLAUDE_MARK}" fill="${color}"/>`
  return `<g data-mark="${program}" transform="translate(${x} ${y}) scale(${size / 24})">${art}</g>`
}

const text = (x: number, y: number, size: number, t: string, color: string, extra = '') =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="750"${extra}>${t}</text>`
const dot = (x: number, y: number, r: number, fill: string, extra = '') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra}/>`
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`

/** A soft light; `breathe` = it slowly brightens and dims (accounts.css; still in a picture). */
const glow = (x: number, y: number, r: number, color: string, breathe: boolean) =>
  `<g${breathe ? ' class="breathe"' : ''}>${dot(x, y, r, color, ' opacity=".17"')}${dot(x, y, r * 0.54, color, ' opacity=".34"')}${dot(x, y, r * 0.23, '#fff')}</g>`

/** The sign in the middle of an account that cannot be used: pause = wait, ? = not known, lock = log in, x = stopped. */
function sign(kind: Signal['kind'], scale: number): string {
  let art: string
  if (kind === 'unknown') art = text(0, 20, 59, '?', '#d2dbe9')
  else if (kind === 'login')
    art =
      `<path fill="none" stroke="#ffd0c2" stroke-width="7" d="M-13 0v-8a13 13 0 1 1 26 0v8"/>` +
      rect(-21, -3, 42, 30, 6, '#ffd0c2') +
      dot(0, 10, 5, '#182032') +
      rect(-2, 10, 4, 10, 1, '#182032')
  else if (kind === 'stopped')
    art = `<path d="M-15-15 15 15m0-30-30 30" stroke="#ffd0c2" stroke-width="10" stroke-linecap="round"/>`
  else art = rect(-17, -19, 12, 38, 3, '#ffb9a2') + rect(5, -19, 12, 38, 3, '#ffb9a2')
  return `<g data-sign="${kind}" transform="translate(50 50) scale(${scale})">${art}</g>`
}

interface Parts extends Drawing {
  col: string
  mute: boolean
  tiny: boolean
  /** The lower of the two, 0..1; 0 when the account cannot be used. */
  power: number
  url: (name: string) => string
}

/** The dot with the account's number, or (no `number`) with the program's logo. */
const badge = (p: Parts, x: number, y: number, number: string | null) =>
  dot(x, y, 18, '#090f1d') +
  dot(x, y, 16, p.mute ? '#bac5d4' : p.col) +
  (number === null
    ? mark(p.program, x - 13, y - 13, 26, '#0a0e1c')
    : text(x, y + 11, 31, number, '#0a0e1c', ' data-number="true"'))

/** A: the left half of the rim is the 5 hours, the right half the week; each fills from the bottom. */
function halo(p: Parts): string {
  const { signal: s, col, mute, tiny } = p
  const sw = tiny ? 10 : 6
  const r = 50 - sw / 2
  let art = dot(50, 50, 49, '#0c1323') + dot(50, 50, 42, mute ? '#171c29' : p.url('body'))
  if (!mute) art += `<path d="M18 37 Q36 3 70 21 Q36 16 18 37" fill="white" opacity=".34"/>`
  const five = [s.five, s.lowFive, 'five'] as const
  const week = [s.week, s.lowWeek, 'week'] as const
  // with only one limit, both halves show it: one gauge that fills the whole rim
  const halves = [
    [-1, ...(s.five === 'none' ? week : five)],
    [1, ...(s.week === 'none' ? five : week)],
  ] as const
  for (const [side, value, low, window] of halves) {
    if (value === 'none') continue
    const point = (f: number) => {
      const t = (tiny ? 0.21 : 0.12) + (Math.PI - (tiny ? 0.42 : 0.24)) * f
      return `${(50 + side * r * Math.sin(t)).toFixed(2)} ${(50 + r * Math.cos(t)).toFixed(2)}`
    }
    const arc = (f: number, stroke: string, width: number, extra: string) =>
      `<path d="M${point(0)} A${r} ${r} 0 0 ${side === -1 ? 1 : 0} ${point(f)}" fill="none" stroke="${stroke}" stroke-linecap="round" stroke-width="${width}"${extra}/>`
    art += arc(1, '#444e60', sw, value === null ? ' stroke-dasharray="3 11"' : '')
    if (value !== null && value > 0) {
      const c = mute ? DIM : low ? LOW : col
      const f = Math.min(1, value / 100)
      if (!mute) art += arc(f, c, sw * 2, ' opacity=".16"')
      art += arc(f, c, sw, ` data-left="${window}"`)
      if (!mute && !tiny) {
        const [x = 0, y = 0] = point(f).split(' ').map(Number)
        art += glow(x, y, low ? 9 : 6, c, low)
      }
    }
  }
  if (mute) art += sign(s.kind, tiny ? 1.18 : 1)
  else art += tiny ? dot(50, 50, 20, p.url('lit')) : mark(p.program, 24, 24, 52, '#fff')
  if (!tiny && p.number !== null) art += badge(p, 96, 7, p.number)
  return art
}

/** B: a bar on each side (5 hours, week) with the number between them. */
function cells(p: Parts): string {
  const { signal: s, col, mute, tiny } = p
  let art = `<path d="M50 1 80 13 90 51 77 86 50 99 23 86 10 51 20 13Z" fill="#080f21" stroke="${mute ? '#596071' : col}" stroke-width="3"/>`
  if (!mute)
    art +=
      `<path d="M50 4 77 16 78 71 50 95 22 71 22 16Z" fill="${p.url('body')}"/>` +
      `<path d="M23 17 50 4 77 17 50 37Z" fill="${col}" opacity=".28"/>` +
      `<path d="M23 17 50 37 50 94 23 78Z" fill="#fff" opacity=".08"/>`
  const bars = [
    [2, s.five, s.lowFive, 'five'],
    [tiny ? 79 : 84, s.week, s.lowWeek, 'week'],
  ] as const
  for (const [x, value, low, window] of bars) {
    if (value === 'none') continue
    const width = tiny ? 19 : 14
    const c = mute ? DIM : low ? LOW : col
    art += rect(x - 2, 14, width + 4, 72, 6, '#060d18') + rect(x, 16, width, 68, 4, '#3a4659')
    if (value !== null && value > 0) {
      const height = Math.min(1, value / 100) * 68
      const y = 84 - height
      art += `<g data-left="${window}">${rect(x, y, width, height, Math.min(3, height / 2), c)}</g>`
      art += rect(x, y, width, Math.min(height, 3), 1, mute ? '#919cac' : '#fff')
      if (!mute && !tiny) art += glow(x + width / 2, y + 2, 10, c, low)
    }
    if (!tiny) for (let k = 1; k < 5; k++) art += rect(x, 16 + k * 13.6, width, 1.7, 0.3, '#0a11248f')
  }
  if (mute) art += sign(s.kind, 1)
  else if (tiny || p.number === null) art += dot(50, 50, 16, 'white')
  else art += text(50, 69, 55, p.number, '#fff', ' data-number="true"')
  if (!tiny) art += badge(p, 50, 90, null)
  return art
}

/** C: a globe filled to the lower of the two, with that number on it. */
function eclipse(p: Parts): string {
  const { signal: s, col, mute, tiny, power } = p
  const low = s.lowFive || s.lowWeek
  let art = dot(50, 50, 48, '#080e1b', ` stroke="${mute ? '#535c70' : col}" stroke-width="3"`)
  if (!mute) {
    const y = 93 - 86 * power
    art +=
      dot(50, 50, 43, p.url('body'), ' opacity=".45"') +
      `<g clip-path="${p.url('clip')}">${rect(6, y, 88, 100, 0, low ? LOW : p.url('lit'))}<path d="M0 ${y}H100" stroke="#fff" stroke-width="${tiny ? 8 : 3}"/></g>`
    if (!tiny) art += `<path d="M12 41A41 41 0 0 1 59 10" stroke="${col}" stroke-width="3" fill="none" opacity=".75"/>`
    if (low) art += glow(50, y, tiny ? 19 : 13, LOW, true)
    if (!tiny)
      art += `<g stroke="#101426" stroke-width="5" paint-order="stroke">${text(50, 62, power === 1 ? 29 : 35, `${Math.round(power * 100)}%`, '#fff')}</g>`
  } else art += sign(s.kind, tiny ? 1.2 : 1.1)
  if (!tiny) {
    if (p.number !== null) art += badge(p, 90, 12, p.number)
    art += dot(14, 16, 17, '#090f1d') + mark(p.program, 1, 3, 26, mute ? '#c2cadd' : col)
  }
  return art
}

/** Whether the icon itself shows the program's logo; where it does not, the text beside it does. */
export const logoInIcon = (theme: IconTheme, signal: Signal, size: number): boolean =>
  size > TINY && (theme !== 'halo' || isLit(signal))

const DRAW: Record<IconTheme, (p: Parts) => string> = { halo, cells, eclipse }

/**
 * How far from its middle each drawing goes, in the 100 wide box: the light at an arc's end, the corner of a bar, the
 * logo on the corner. In the page that may lie outside the box; a picture ends there.
 */
const REACH: Record<IconTheme, number> = { halo: 57, cells: 65, eclipse: 67 }

/** `reach` = how far from the middle the box goes; 50 is the icon's own size in the page. */
function draw(theme: IconTheme, d: Drawing, reach: number): string {
  const col = HEX.test(d.hex) ? d.hex : DIM
  const id = d.uid.replace(/[^\w-]/g, '')
  const { signal: s, size } = d
  const mute = !isLit(s)
  const power = mute ? 0 : (usableOf(s.five, s.week) ?? 0) / 100
  const url = (name: string) => `url(#${id}${name})`
  const gradient = (name: string, stops: [number, string, number?][], at = 'cx=".34" cy=".2" r=".8"') =>
    `<radialGradient id="${id}${name}" ${at}>${stops
      .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
      .join('')}</radialGradient>`
  const defs =
    '<defs>' +
    gradient('body', [
      [0, col, 0.45 + power * 0.48],
      [0.5, col, 0.16 + power * 0.38],
      [0.86, '#090e22', 0.85],
      [1, col, 0.35],
    ]) +
    gradient(
      'shine',
      [
        [0, '#ffffff', 0.56],
        [0.28, col, 0.3],
        [1, col, 0],
      ],
      'cx=".5" cy=".5" r=".5"',
    ) +
    gradient('lit', [
      [0, '#fff'],
      [0.32, col],
      [1, col, 0.42],
    ]) +
    `<clipPath id="${id}clip">${dot(50, 50, 43, '#fff')}</clipPath></defs>`
  // the light around a lit icon fades out where a picture ends
  const around = reach > 50 ? reach : 73
  const shine = mute ? '' : `<g opacity="${(0.28 + power * 0.66).toFixed(2)}">${dot(50, 50, around, url('shine'))}</g>`
  const art = DRAW[theme]({ ...d, col, mute, tiny: size <= TINY, power, url })
  const box = `${50 - reach} ${50 - reach} ${2 * reach} ${2 * reach}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${box}" overflow="visible" aria-hidden="true">${defs}${shine}${art}</svg>`
}

/** The icon as it stands in the page. */
export const iconSvg = (theme: IconTheme, d: Drawing): string => draw(theme, d, 50)

/**
 * The icon as a still picture for an `<img>`, which may be rounded to a circle: everything lies inside that circle.
 * No number badge: the tag stands beside a picture.
 */
export const iconPicture = (theme: IconTheme, d: Omit<Drawing, 'number'>): string =>
  draw(theme, { ...d, number: null }, REACH[theme])
