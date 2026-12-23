/** public/board-start.js, run as the board's page runs it: in a frame of the hub, beside a card as Backlog.md draws it. */
import { beforeEach, expect, it, vi } from 'vitest'
import source from '../../../public/board-start.js?raw'

const HUB = 'http://hub.test'
const send = vi.fn()

/** An open card, as Backlog.md 1.55 draws it. */
function open(heading: string, first = '<button title="Edit">Edit</button>') {
  document.body.innerHTML = `<div role="dialog"><div><h2>${heading}</h2><div>
    <div>${first}</div><button aria-label="Close modal">×</button></div></div></div>`
}
const button = () => document.querySelector<HTMLButtonElement>('.hub-start')
/** The script looks again after a change of the page, in a microtask. */
const settled = () => new Promise((done) => setTimeout(done))

function run({ framed = true } = {}) {
  vi.spyOn(window, 'parent', 'get').mockReturnValue(framed ? ({} as Window) : window)
  vi.spyOn(document, 'referrer', 'get').mockReturnValue(`${HUB}/`)
  vi.spyOn(document, 'currentScript', 'get').mockReturnValue(
    Object.assign(document.createElement('script'), { src: `${HUB}/board-start.js` }),
  )
  // a plain script, not a module: run it as the browser runs a <script>
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call
  new Function(source)()
}

beforeEach(() => {
  send.mockClear()
  vi.unstubAllGlobals()
  // a new body: the script of the test before still watches the old one
  document.body = document.createElement('body')
  document.head.innerHTML = ''
  history.replaceState(null, '', '/board')
})

it('puts one button on the open card, before its Close, and takes it away when the card is edited', async () => {
  run()
  expect(button()).toBeNull()
  history.replaceState(null, '', '/board/ABC-12/a-soup')
  open('ABC-12 — A soup')
  await settled()
  expect(document.querySelectorAll('.hub-start')).toHaveLength(1)
  expect(button()?.nextElementSibling).toHaveAttribute('aria-label', 'Close modal')
  document.querySelector('[title=Edit]')?.remove()
  await settled()
  expect(button()).toBeNull()
})

it('asks the hub, over its connector, for the sheet of the card that is open now', async () => {
  history.replaceState(null, '', '/tasks/ABC-12/a-soup')
  open('ABC-12 — A soup')
  run()
  history.replaceState(null, '', '/tasks/ABC-13')
  open('ABC-13 — Bread')
  await settled()
  button()?.click()
  const connector = document.querySelector<HTMLScriptElement>('script')
  expect(connector?.src).toBe(`${HUB}/connector.js`)
  vi.stubGlobal('hub', { send })
  connector?.dispatchEvent(new Event('load'))
  expect(send.mock.calls).toEqual([['sheet', { card: 'ABC-13' }]])
  button()?.click()
  expect(document.querySelectorAll('script')).toHaveLength(1)
  expect(send).toHaveBeenCalledTimes(2)
})

it.each([
  ['another dialog over the card', '/board/ABC-12/a-soup', 'Delete this card?'],
  ['a card whose id only begins the same', '/board/ABC-1', 'ABC-12 — A soup'],
  ['a page that names no card', '/drafts', 'ABC-12 — A soup'],
  ['a card that is being edited', '/board/ABC-12/a-soup', 'ABC-12 — A soup', '<button>Save</button>'],
])('puts no button on %s', async (_, address, heading, first?: string) => {
  history.replaceState(null, '', address)
  open(heading, first)
  run()
  await settled()
  expect(button()).toBeNull()
})

it('does nothing on a board opened outside the hub', async () => {
  history.replaceState(null, '', '/board/ABC-12')
  open('ABC-12 — A soup')
  run({ framed: false })
  await settled()
  expect(button()).toBeNull()
})
