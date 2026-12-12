import { act, render } from '@testing-library/react'
import { useEffect, useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Plugin } from '../../api/types'
import { usePluginLink, type LinkHandlers, type LinkSend } from './usePluginLink'

const PAGE = 'https://terminal.example/page'
const ORIGIN = 'https://terminal.example'
const plugin: Plugin = { id: 't', name: 'T', running: true, page: PAGE, uses: ['accounts', 'select'], gives: ['open'] }

let send: LinkSend = () => undefined
const keepSend = (s: LinkSend) => {
  send = s
}

function Host({ values, handlers }: { values: Record<string, unknown>; handlers: LinkHandlers }) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const linkSend = usePluginLink(frameRef, plugin, values, handlers)
  useEffect(() => {
    keepSend(linkSend)
  }, [linkSend])
  return <iframe ref={frameRef} title="t" />
}

function setup(values: Record<string, unknown> = { accounts: [1], theme: 'dark' }) {
  const handlers = { open: vi.fn(), sheet: vi.fn() }
  const view = render(<Host values={values} handlers={handlers} />)
  const frame = view.container.querySelector('iframe')
  const win = frame?.contentWindow
  if (!win) throw new Error('no frame window')
  const posted = vi.spyOn(win, 'postMessage').mockImplementation(() => undefined)
  const from = (data: unknown, origin = ORIGIN, source: MessageEventSource | null = win) => {
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data, origin, source }))
    })
  }
  return { view, handlers, posted, from, win }
}

describe('usePluginLink', () => {
  it('sends nothing before the page says it is ready, then only what it uses', () => {
    const { posted, from } = setup()
    expect(posted).not.toHaveBeenCalled()
    from({ hub: 1, type: 'ready' })
    expect(posted).toHaveBeenCalledTimes(1)
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'accounts', data: [1] }, ORIGIN)
  })

  it('takes only what the plug-in gives, from its own frame and origin', () => {
    const { handlers, from } = setup()
    from({ hub: 1, type: 'open', data: { id: 'x' } })
    expect(handlers.open).toHaveBeenCalledWith({ id: 'x' })
    from({ hub: 1, type: 'sheet', data: {} })
    expect(handlers.sheet).not.toHaveBeenCalled()
    from({ hub: 1, type: 'open', data: 'evil' }, 'http://evil.example')
    from({ hub: 1, type: 'open', data: 'evil' }, ORIGIN, window)
    from({ hub: 2, type: 'open', data: 'evil' })
    from('open')
    expect(handlers.open).toHaveBeenCalledTimes(1)
  })

  it('sends a changed value at once, and one-off messages it uses', () => {
    const { view, posted, from } = setup()
    from({ hub: 1, type: 'ready' })
    posted.mockClear()
    view.rerender(<Host values={{ accounts: [2], theme: 'light' }} handlers={{}} />)
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'accounts', data: [2] }, ORIGIN)
    posted.mockClear()
    send('select', { id: 'a' })
    send('close', { id: 'a' })
    expect(posted).toHaveBeenCalledTimes(1)
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'select', data: { id: 'a' } }, ORIGIN)
  })
})
