import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeServer } from '../../../test/api'
import { check } from '../../../test/fixtures'
import { CheckStatus } from './CheckStatus'

const AT = new Date(2026, 2, 14, 13, 5, 10).getTime()
const good = check({ at: AT / 1000 })

/** The server's answers from now on: each call of `give` changes what the next polls get. */
let reply: () => unknown
const give = (f: () => unknown) => {
  reply = f
}
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

let server: ReturnType<typeof fakeServer>

beforeEach(() => {
  vi.useFakeTimers({ now: AT })
  give(() => good)
  server = fakeServer({ 'GET /api/check': () => reply() })
})
afterEach(() => {
  Reflect.deleteProperty(document, 'hidden')
  vi.useRealTimers()
})

describe('CheckStatus', () => {
  it('says the check runs, with the time of the last one, and follows it', async () => {
    render(<CheckStatus offline={false} />)
    expect(screen.getByText('check: waiting for the server')).toBeInTheDocument()
    await pass(0)
    expect(screen.getByText('check running 13:05:10')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    give(() => check({ at: AT / 1000 + 5 }))
    await pass(5000)
    expect(screen.getByText('check running 13:05:15')).toBeInTheDocument()
  })

  it('says the memory of the terminal in its tooltip', async () => {
    give(() => check({ renderer: { pid: 1, ws: 410, private: 434, limit: 700 } }))
    render(<CheckStatus offline={false} />)
    await pass(0)
    expect(screen.getByText(/check running/).parentElement).toHaveAttribute(
      'title',
      expect.stringContaining('Terminal memory: 434 MB of 700 MB'),
    )
  })

  it('turns red with every reason, and quiet again', async () => {
    render(<CheckStatus offline={false} />)
    await pass(0)
    give(() => check({ ok: false, reasons: ['the terminal does not answer', 'the check is late'] }))
    await pass(5000)
    expect(screen.getByRole('alert')).toHaveTextContent('the terminal does not answer; the check is late')
    give(() => good)
    await pass(5000)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('turns red when the server has no check', async () => {
    give(() => ({ status: 404, body: { error: 'no such route' } }))
    render(<CheckStatus offline={false} />)
    await pass(0)
    expect(screen.getByRole('alert')).toHaveTextContent('check not running: no such route')
  })

  it('turns red when the server is gone, and drops the old reasons', async () => {
    give(() => check({ ok: false, reasons: ['the terminal does not answer'] }))
    render(<CheckStatus offline={false} />)
    await pass(0)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    )
    await pass(5000)
    expect(screen.getByRole('alert').textContent).toBe('server not answering')
  })

  it('turns red when the server hangs, with one request waiting at a time', async () => {
    render(<CheckStatus offline={false} />)
    await pass(0)
    const hang = vi.fn(() => new Promise<Response>(() => undefined))
    vi.stubGlobal('fetch', hang)
    await pass(15000)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await pass(7000)
    expect(screen.getByRole('alert')).toHaveTextContent('server not answering')
    expect(hang).toHaveBeenCalledTimes(1)
  })

  it('asks nothing while hidden and does not call that silence', async () => {
    render(<CheckStatus offline={false} />)
    await pass(0)
    setHidden(true)
    await pass(60000)
    expect(server.fetch).toHaveBeenCalledTimes(1)
    setHidden(false)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await pass(0)
    expect(server.fetch).toHaveBeenCalledTimes(2)
  })

  it('shares its place with the state poll that failed', async () => {
    render(<CheckStatus offline />)
    await pass(0)
    expect(screen.getByRole('alert').textContent).toBe('server not answering')
  })
})
