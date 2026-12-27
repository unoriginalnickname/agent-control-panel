import { act, render } from '@testing-library/react'
import { useEffect, useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Plugin } from '../../api/types'
import type { LinkHandlers } from '../plugins/usePluginLink'
import { useTerminal, type Terminal } from './useTerminal'

const PAGE = 'https://terminal.example/page'
const ORIGIN = 'https://terminal.example'
const base: Plugin = {
  id: 'term',
  name: 'Terminal',
  running: true,
  page: PAGE,
  uses: ['shown', 'tablist', 'select', 'close', 'view', 'add', 'rename', 'parent'],
  gives: ['open', 'tabs'],
}
const noHandlers: LinkHandlers = {}

let term: Terminal | undefined
const keep = (t: Terminal) => {
  term = t
}
const current = (): Terminal => {
  if (!term) throw new Error('no terminal yet')
  return term
}

function Host({ plugin, shown }: { plugin: Plugin; shown: boolean }) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const t = useTerminal(frameRef, plugin, {}, shown, noHandlers)
  useEffect(() => {
    keep(t)
  })
  return <iframe ref={frameRef} title="terminal" />
}

function setup(plugin: Plugin = base) {
  term = undefined
  const view = render(<Host plugin={plugin} shown />)
  const win = view.container.querySelector('iframe')?.contentWindow
  if (!win) throw new Error('no frame window')
  const posted = vi.spyOn(win, 'postMessage').mockImplementation(() => undefined)
  const from = (type: string, data?: unknown) => {
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { hub: 1, type, data }, origin: ORIGIN, source: win }))
    })
  }
  return { view, posted, from }
}

const TREE = { active: 'a', tabs: [{ id: 'a', name: 'One', alive: true }] }

describe('useTerminal', () => {
  it('tells the terminal it is shown and that the hub draws the list', () => {
    const { posted, from } = setup()
    from('ready')
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'shown', data: true }, ORIGIN)
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'tablist', data: 'hub' }, ORIGIN)
  })

  it('takes the open tab and the tab tree, and ignores a tree that is not one', () => {
    const { from } = setup()
    from('open', { id: 7, name: 'Seven', account: 'x', alive: true })
    expect(current().open).toEqual({ id: '7', name: 'Seven', account: 'x', alive: true })
    from('tabs', TREE)
    expect(current().tree?.tabs.map((t) => t.id)).toEqual(['a'])
    from('tabs', 'nonsense')
    expect(current().tree?.active).toBe('a')
  })

  it('has no tree when the terminal keeps its own list, and no move without "parent"', () => {
    const { from } = setup({ ...base, uses: ['shown', 'select'] })
    from('tabs', TREE)
    expect(current().tree).toBeNull()
    expect(current().move).toBeUndefined()
  })

  it('tells the terminal what each tab is called, from its card (DEV-180)', async () => {
    const answer = {
      tabs: { a: { card: 'DEV-7', kind: 'work', title: 'SOUP - a pot of it', at: '2026-12-26 20:08:15' } },
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(answer)))),
    )
    const { posted, from } = setup({ ...base, uses: [...(base.uses ?? []), 'names'] })
    from('ready')
    from('tabs', TREE)
    await vi.waitFor(() => {
      expect(posted).toHaveBeenCalledWith(
        {
          hub: 1,
          type: 'names',
          data: {
            a: {
              name: 'Soup: work',
              line: 'Soup: work · a pot of it · DEV-7 · SOUP · started 20:08',
              hover: 'Soup: work\na pot of it\nDEV-7 · SOUP · started 20:08',
            },
          },
        },
        ORIGIN,
      )
    })
    vi.unstubAllGlobals()
  })

  it('turns the list clicks into messages', () => {
    const { posted, from } = setup()
    from('ready')
    posted.mockClear()
    const t = current()
    t.select('a')
    t.close('a')
    t.view('all')
    t.add('b', { x: 1, y: 2 })
    t.rename('a', 'New')
    t.move?.('b', 'a')
    expect(posted.mock.calls.map(([m]) => m as unknown)).toEqual([
      { hub: 1, type: 'select', data: { id: 'a' } },
      { hub: 1, type: 'close', data: { id: 'a' } },
      { hub: 1, type: 'view', data: 'all' },
      { hub: 1, type: 'add', data: { id: 'b', x: 1, y: 2 } },
      { hub: 1, type: 'rename', data: { id: 'a', name: 'New' } },
      { hub: 1, type: 'parent', data: { id: 'b', parent: 'a' } },
    ])
  })
})
