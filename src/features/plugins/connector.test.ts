/** public/connector.js, the page's half of the plug-in contract, run as a plug-in page runs it: in a frame of the hub. */
import { expect, it, vi } from 'vitest'
import source from '../../../public/connector.js?raw'

const HUB = 'http://hub.test'

it('says in every pong how long its long tasks took and what the page reports about itself (hubStats)', () => {
  const posted = vi.fn<(message: { type: string; data: Record<string, unknown> }, origin: string) => void>()
  const parent = { postMessage: posted }
  vi.spyOn(window, 'parent', 'get').mockReturnValue(parent as unknown as Window)
  vi.spyOn(document, 'currentScript', 'get').mockReturnValue(
    Object.assign(document.createElement('script'), { src: `${HUB}/connector.js` }),
  )
  let tasks: (durations: number[]) => void = () => undefined
  vi.stubGlobal(
    'PerformanceObserver',
    class {
      constructor(callback: (list: { getEntries: () => { duration: number }[] }) => void) {
        tasks = (durations) => {
          callback({ getEntries: () => durations.map((duration) => ({ duration })) })
        }
      }
      observe(): void {
        // the test feeds the tasks itself
      }
    },
  )
  // the connector is a plain script, not a module: run it as the browser runs a <script>
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call
  new Function(source)()

  /** The hub's ping, as the frame gets it; gives back what the page posted as its pong. */
  const ping = () => {
    posted.mockClear()
    const e = new Event('message')
    Object.defineProperties(e, {
      source: { value: parent },
      origin: { value: HUB },
      data: { value: { hub: 1, type: 'ping' } },
    })
    window.dispatchEvent(e)
    expect(posted).toHaveBeenCalledTimes(1)
    expect(posted.mock.calls[0]?.[0].type).toBe('pong')
    return posted.mock.calls[0]?.[0].data
  }

  expect(ping()).toMatchObject({ long: '0/0ms' })

  tasks([60.4, 120.4])
  vi.stubGlobal('hubStats', () => ({ tabs: 2, rxk: 40 }))
  expect(ping()).toMatchObject({ long: '2/181ms', tabs: 2, rxk: 40 })

  // figures that throw must not cost the hub its pong: a silent page is reloaded
  vi.stubGlobal('hubStats', () => {
    throw new Error('no tabs yet')
  })
  expect(ping()).toMatchObject({ long: '2/181ms', stats: 'Error: no tabs yet' })
  vi.unstubAllGlobals()
})
