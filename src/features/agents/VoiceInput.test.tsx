import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { VoiceInput } from './VoiceInput'

const mocks = vi.hoisted(() => ({ run: vi.fn(), read: vi.fn(), cancel: vi.fn() }))
vi.mock('../../hooks/useChange', () => ({ useChange: () => ({ run: mocks.run }) }))
vi.mock('./captureSpeech', async (importOriginal) => {
  const real = await importOriginal<{ captureSpeech: typeof captureSpeech }>()
  return { captureSpeech: vi.fn(real.captureSpeech) }
})
import { captureSpeech } from './captureSpeech'
const view = (id = '1', name = 'Agent', session = 'abc') => (
  <VoiceInput key={id + ':' + session} id={id} session={session} name={name} />
)
const key = { code: 'Space', key: ' ' }
function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}
function setup() {
  const page = render(view())
  const field = screen.getByRole<HTMLInputElement>('textbox')
  field.focus()
  const down = () => fireEvent.keyDown(field, key)
  const up = () => fireEvent.keyUp(field, key)
  return { field, down, up, page }
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('speechSynthesis', { cancel: mocks.cancel })
  mocks.run.mockResolvedValue({ ok: true, answer: { state: 'queued' } })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.clearAllMocks()
  vi.mocked(captureSpeech).mockReset()
})
it('inserts one tap at the selection and preserves rolling key order', () => {
  const { field, down, up } = setup()
  field.value = 'ab'
  field.setSelectionRange(1, 1)
  down()
  fireEvent.keyDown(field, { ...key, repeat: true })
  up()
  expect(field.value).toBe('a b')
  down()
  fireEvent.keyDown(field, { key: 'c' })
  up()
  expect(field.value).toBe('a  b')
  expect(captureSpeech).not.toHaveBeenCalled()
})
it('interrupts playback, shows recording and stops the mic on Escape', async () => {
  const stop = vi.fn()
  vi.stubGlobal('navigator', {
    mediaDevices: { getUserMedia: () => Promise.resolve({ getAudioTracks: () => [], getTracks: () => [{ stop }] }) },
  })
  vi.stubGlobal(
    'MediaRecorder',
    class {
      stream: MediaStream
      constructor(stream: MediaStream) {
        this.stream = stream
      }
      start = vi.fn()
    },
  )
  const { field, down } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  expect(screen.getByRole('status').textContent).toContain('Recording')
  expect(mocks.cancel).toHaveBeenCalledOnce()
  fireEvent.keyDown(field, { key: 'Escape' })
  expect(stop).toHaveBeenCalledOnce()
})
it.each(['How is it going?', 'Hur går det?', 'Please run the tests.', 'Hej!'])(
  'sends %s once on release',
  async (text) => {
    vi.mocked(captureSpeech).mockReturnValue(() => Promise.resolve(text))
    const { down, up, field } = setup()
    down()
    await act(() => vi.advanceTimersByTimeAsync(350))
    fireEvent.keyDown(field, { ...key, repeat: true })
    await act(async () => {
      await Promise.resolve()
      up()
      up()
    })
    expect(mocks.run).toHaveBeenCalledExactlyOnceWith('/api/voice-message', { id: '1', session: 'abc', text })
  },
)
it.each(['Delete the branch', 'Merge it', 'Skicka filen', 'Ta bort den', 'Hur går det? Send the report.'])(
  'confirms %s with recipient',
  async (text) => {
    vi.mocked(captureSpeech).mockReturnValue(() => Promise.resolve(text))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const { down, up, field } = setup()
    field.value = text.startsWith('Delete') ? 'unfinished' : ''
    for (const count of [0, 1]) {
      down()
      await act(() => vi.advanceTimersByTimeAsync(350))
      await act(async () => {
        await Promise.resolve()
        up()
      })
      expect(confirm).toHaveBeenCalledWith(expect.stringContaining('#1 Agent'))
      expect(confirm).toHaveBeenCalledWith(expect.stringContaining(text))
      expect(mocks.run).toHaveBeenCalledTimes(count)
      expect(field.value).toBe(text.startsWith('Delete') ? 'unfinished' : '')
    }
  },
)
it.each(['recording', 'transcription'])('keeps speech across a title change during %s', async (phase) => {
  const result = deferred<string>()
  vi.mocked(captureSpeech).mockReturnValue(() => result.promise)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  const { down, up, page } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  if (phase === 'recording') page.rerender(view('1', 'Checking tests'))
  up()
  if (phase === 'transcription') page.rerender(view('1', 'Checking tests'))
  const text = 'Ta bort den'
  await act(async () => {
    result.resolve(text)
    await result.promise
  })
  expect(confirm).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('#1 Checking tests'))
  expect(mocks.run).toHaveBeenCalledExactlyOnceWith('/api/voice-message', { id: '1', session: 'abc', text })
})
it.each(['blur', 'switch', 'session', 'edit', 'hide'])('invalidates pending transcription on %s', async (reason) => {
  const result = deferred<string>()
  vi.mocked(captureSpeech).mockReturnValue(() => result.promise)
  const { down, up, field, page } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  up()
  if (reason === 'blur') fireEvent.blur(window)
  if (reason === 'switch') page.rerender(view('2'))
  if (reason === 'session') page.rerender(view('1', 'Agent', 'def'))
  if (reason === 'edit') fireEvent.input(field)
  if (reason === 'hide') fireEvent(document, new Event('visibilitychange'))
  await act(async () => {
    await Promise.resolve()
    result.resolve('How is it going?')
  })
  expect(mocks.run).not.toHaveBeenCalled()
})
it('taps Space during transcription and discards the delayed result', async () => {
  const result = deferred<string>()
  vi.mocked(captureSpeech).mockReturnValue(() => result.promise)
  const { field, down, up } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  up()
  expect(screen.getByRole('status')).toHaveTextContent('Transcribing')
  down()
  fireEvent.keyDown(field, { ...key, repeat: true })
  up()
  up()
  await act(async () => {
    result.resolve('Hur går det?')
    await result.promise
  })
  expect(field.value).toBe(' ')
  expect(mocks.run).not.toHaveBeenCalled()
  expect(captureSpeech).toHaveBeenCalledOnce()
})
it('keeps the original typed draft when the agent refuses delivery', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  mocks.run.mockResolvedValueOnce({ ok: false, problem: 'Agent unavailable or changed' })
  const { field } = setup()
  field.value = ' my draft '
  await act(async () => {
    fireEvent.keyDown(field, { key: 'Enter' })
    await Promise.resolve()
  })
  expect(screen.getByRole('status')).toHaveTextContent('Agent unavailable or changed')
  expect(field.value).toBe(' my draft ')
})
it.each([false, true])('clears only an unchanged draft after acceptance (edited %s)', async (edited) => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const result = deferred<unknown>()
  mocks.run.mockReturnValueOnce(result.promise)
  const { field } = setup()
  field.value = ' my draft '
  fireEvent.keyDown(field, { key: 'Enter' })
  expect(mocks.run).toHaveBeenCalledExactlyOnceWith('/api/voice-message', { id: '1', session: 'abc', text: 'my draft' })
  expect(field.value).toBe(' my draft ')
  if (edited) fireEvent.input(field, { target: { value: 'later edits' } })
  await act(async () => {
    result.resolve({ ok: true, answer: { state: 'queued' } })
    await result.promise
  })
  expect(field.value).toBe(edited ? 'later edits' : '')
})
it('keeps a pending send and later edits across a title change', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  const result = deferred<unknown>()
  mocks.run.mockReturnValueOnce(result.promise)
  const { field, page } = setup()
  fireEvent.input(field, { target: { value: 'first instruction' } })
  fireEvent.keyDown(field, { key: 'Enter' })
  page.rerender(view('1', 'Final checks'))
  fireEvent.input(field, { target: { value: 'later unsent draft' } })
  confirm.mockReturnValue(false)
  fireEvent.keyDown(field, { key: 'Enter' })
  await act(async () => {
    result.resolve({ ok: true, answer: { state: 'queued' } })
    await result.promise
  })
  expect(field.value).toBe('later unsent draft')
  expect(confirm).toHaveBeenCalledOnce()
  fireEvent.keyDown(field, { key: 'Enter' })
  expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('#1 Final checks'))
  expect(mocks.run).toHaveBeenCalledOnce()
})
it('closes a late microphone and never sends after release during permission', async () => {
  const stream = deferred<unknown>()
  const stop = vi.fn()
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => stream.promise } })
  const { down, up } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  await act(async () => {
    await Promise.resolve()
    up()
  })
  await act(async () => {
    await Promise.resolve()
    stream.resolve({ getTracks: () => [{ stop }] })
  })
  expect(stop).toHaveBeenCalledOnce()
  expect(mocks.run).not.toHaveBeenCalled()
})
it('handles denied permission', async () => {
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.reject(new Error('Denied')) } })
  const { down, up } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  up()
  expect(screen.getByRole('status').textContent).toContain('unavailable')
  expect(mocks.run).not.toHaveBeenCalled()
})
