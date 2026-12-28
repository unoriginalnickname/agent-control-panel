import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { VoiceInput } from './VoiceInput'
import type * as Speech from './captureSpeech'

const mocks = vi.hoisted(() => ({ run: vi.fn(), cancel: vi.fn() }))
const createURL = vi.fn(() => 'blob:local')
const revokeURL = vi.fn()
vi.mock('../../hooks/useChange', () => ({ useChange: () => ({ run: mocks.run }) }))
vi.mock('./captureSpeech', async (importOriginal) => {
  const real = await importOriginal<typeof Speech>()
  return { ...real, captureSpeech: vi.fn(real.captureSpeech), transcribeRecording: vi.fn(real.transcribeRecording) }
})
import { captureSpeech, transcribeRecording } from './captureSpeech'
function transcript(read: () => Promise<string>) {
  vi.mocked(captureSpeech).mockReturnValue(() => Promise.resolve(new Blob(['speech'])))
  vi.mocked(transcribeRecording).mockImplementation(read)
}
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
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = createURL
      static override revokeObjectURL = revokeURL
    },
  )
  vi.stubGlobal('speechSynthesis', { cancel: mocks.cancel })
  mocks.run.mockResolvedValue({ ok: true, answer: { state: 'queued' } })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.clearAllMocks()
  vi.mocked(captureSpeech).mockReset()
  vi.mocked(transcribeRecording).mockReset()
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
    class extends EventTarget {
      stream: MediaStream
      constructor(stream: MediaStream) {
        super()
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
    transcript(() => Promise.resolve(text))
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
    transcript(() => Promise.resolve(text))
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
  transcript(() => result.promise)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  const { down, up, page } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  if (phase === 'recording') page.rerender(view('1', 'Checking tests'))
  await act(async () => {
    up()
    await Promise.resolve()
  })
  expect(transcribeRecording).toHaveBeenCalledOnce()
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
  transcript(() => result.promise)
  const { down, up, field, page } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(146000))
  await act(async () => {
    up()
    await Promise.resolve()
  })
  expect(transcribeRecording).toHaveBeenCalledOnce()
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
  transcript(() => result.promise)
  const { field, down, up } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  await act(async () => {
    up()
    await Promise.resolve()
  })
  expect(transcribeRecording).toHaveBeenCalledOnce()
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
function microphone() {
  const track = Object.assign(new EventTarget(), { stop: vi.fn() })
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] }
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.resolve(stream) } })
  const recorders: Recorder[] = []
  class Recorder extends EventTarget {
    stream = stream
    state = 'inactive'
    ondataavailable?: (event: { data: Blob }) => void
    onerror?: () => void
    start() {
      recorders.push(this)
      this.state = 'recording'
    }
    emit(part: BlobPart) {
      this.ondataavailable?.({ data: new Blob([part]) })
    }
    stop() {
      this.state = 'inactive'
      this.emit('end')
      this.dispatchEvent(new Event('stop'))
    }
  }
  vi.stubGlobal('MediaRecorder', Recorder)
  const fetch = vi.fn<typeof window.fetch>()
  vi.stubGlobal('fetch', fetch)
  return {
    track,
    fetch,
    recorder: () => {
      const first = recorders[0]
      if (!first) throw new Error('No recorder')
      return first
    },
  }
}

it('keeps one ordered recording through 45s and several more cutoffs, then submits once', async () => {
  const { track, fetch, recorder } = microphone()
  fetch.mockImplementation((_url, init) => {
    if (typeof init?.body !== 'string') throw new Error('Missing recording')
    const { audio } = JSON.parse(init.body) as { audio: string }
    return Promise.resolve(Response.json({ text: atob(audio) }))
  })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  const { down, up, field } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  recorder().emit('begin ')
  await act(() => vi.advanceTimersByTimeAsync(45000))
  expect(screen.getByRole('status')).toHaveTextContent('● Recording')
  recorder().emit('boundary ')
  fireEvent.keyDown(field, { ...key, repeat: true })
  await act(() => vi.advanceTimersByTimeAsync(101000))
  recorder().emit('later ')
  expect(track.stop).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
  expect(mocks.run).not.toHaveBeenCalled()
  vi.useRealTimers()
  up()
  up()
  await screen.findByText('Queued')
  expect(track.stop).toHaveBeenCalledOnce()
  expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/transcribe', expect.anything())
  expect(confirm).toHaveBeenCalledOnce()
  expect(mocks.run).toHaveBeenCalledExactlyOnceWith('/api/voice-message', {
    id: '1',
    session: 'abc',
    text: 'begin boundary later end',
  })
})
it.each(['pending', 'complete'])('owns Space repeats after mute with recorder stop %s', async (stop) => {
  const { track, fetch, recorder } = microphone()
  const { field, down } = setup()
  field.value = 'unsent message'
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  field.select()
  recorder().emit('begin ')
  if (stop === 'pending') recorder().stop = vi.fn()
  await act(async () => {
    track.dispatchEvent(new Event('mute'))
    await vi.advanceTimersByTimeAsync(0)
  })
  expect(screen.queryByLabelText('Captured speech') !== null).toBe(stop === 'complete')
  fireEvent.keyDown(field, { key: 'Shift', shiftKey: true })
  expect.soft(fireEvent.keyDown(field, { ...key, repeat: true, shiftKey: true })).toBe(false)
  expect(fireEvent.keyDown(field, { key: 'Tab', shiftKey: true })).toBe(true)
  field.blur()
  fireEvent.keyUp(document.body, key)
  if (stop === 'pending') {
    await act(async () => {
      recorder().emit('end')
      recorder().dispatchEvent(new Event('stop'))
      await vi.advanceTimersByTimeAsync(0)
    })
  }
  expect(screen.getByLabelText('Captured speech')).toBeVisible()
  expect(field).toHaveValue('unsent message')
  expect(fetch).not.toHaveBeenCalled()
  expect(mocks.run).not.toHaveBeenCalled()
  field.focus()
  expect(fireEvent.keyDown(field, { ...key, shiftKey: true, repeat: true })).toBe(true)
})
it.each([
  'duration',
  'size',
  'mute',
  'ended',
  'error',
  'blur',
  'Tab',
  'Shift+Tab with Space repeat',
  'Alt',
  'hidden',
  'unexpected stop',
  'missing stop',
  'stop failed',
])('recovers captured audio without sending after %s', async (reason) => {
  const { track, fetch, recorder } = microphone()
  const { field, down, up } = setup()
  field.value = 'draft'
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  recorder().emit('begin ')
  await act(async () => {
    if (reason === 'duration') {
      await vi.advanceTimersByTimeAsync(270000)
    }
    if (reason === 'size') recorder().emit(new Uint8Array(6000000))
    if (reason === 'error') recorder().onerror?.()
    if (reason === 'mute' || reason === 'ended') track.dispatchEvent(new Event(reason))
    if (reason === 'blur') fireEvent.blur(window)
    if (reason === 'Shift+Tab with Space repeat') {
      await vi.advanceTimersByTimeAsync(46000)
      field.select()
      fireEvent.keyDown(field, { key: 'Shift', shiftKey: true })
      expect(fireEvent.keyDown(field, { ...key, repeat: true, shiftKey: true })).toBe(false)
      expect(fireEvent.keyDown(field, { key: 'Tab', shiftKey: true })).toBe(true)
      fireEvent.blur(field)
    }
    if (reason === 'Tab' || reason === 'Alt') {
      await vi.advanceTimersByTimeAsync(46000)
      fireEvent.keyDown(field, { key: reason })
      fireEvent.blur(reason === 'Tab' ? field : window)
    }
    if (reason === 'hidden') fireEvent(document, new Event('visibilitychange'))
    if (reason === 'unexpected stop') recorder().stop()
    if (reason === 'stop failed') {
      recorder().stop = () => {
        throw new Error('device gone')
      }
      up()
    }
    if (reason === 'missing stop') {
      recorder().stop = vi.fn()
      up()
      await vi.advanceTimersByTimeAsync(5000)
    }
  })
  if (reason === 'duration') {
    expect(screen.getByRole('status')).toHaveTextContent('30 seconds left')
    await act(() => vi.advanceTimersByTimeAsync(30000))
    expect(screen.getByRole('status')).toHaveTextContent('5 minute limit')
  }
  up()
  up()
  expect(track.stop).toHaveBeenCalledOnce()
  expect(fetch).not.toHaveBeenCalled()
  expect(screen.getByText(/Nothing sent/)).toBeVisible()
  expect(screen.getByLabelText('Captured speech')).toHaveAttribute('src', 'blob:local')
  expect(createURL).toHaveBeenCalledOnce()
  fetch.mockResolvedValue(Response.json({ text: 'Hur går det?' }))
  vi.useRealTimers()
  fireEvent.click(screen.getByText('Transcribe without sending'))
  expect(await screen.findByLabelText('Recovered transcript')).toHaveValue('Hur går det?')
  expect(fetch).toHaveBeenCalledOnce()
  const body = fetch.mock.calls[0]?.[1]?.body
  if (typeof body !== 'string') throw new Error('Missing recording')
  const { audio } = JSON.parse(body) as { audio: string }
  const data = atob(audio)
  expect(data.startsWith('begin ')).toBe(true)
  if (reason !== 'missing stop' && reason !== 'stop failed') expect(data.endsWith('end')).toBe(true)
  expect(field.value).toBe('draft')
  expect(mocks.run).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Discard'))
  expect(revokeURL).toHaveBeenCalledWith('blob:local')
  expect(screen.queryByLabelText('Speech recovery')).toBeNull()
})

it('keeps an oversized final slice for local playback only', async () => {
  const { recorder, fetch } = microphone()
  const { down, up } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  const mic = recorder()
  mic.stop = () => {
    mic.state = 'inactive'
    mic.emit(new Uint8Array(8000001))
    mic.dispatchEvent(new Event('stop'))
  }
  await act(async () => {
    up()
    await Promise.resolve()
  })
  expect(screen.getByText(/Too large to transcribe/)).toBeVisible()
  expect(screen.getByLabelText('Captured speech')).toBeVisible()
  expect(fetch).not.toHaveBeenCalled()
  expect(mocks.run).not.toHaveBeenCalled()
})

it.each(['slow', 'timeout', 'busy', 'escape'])('handles a %s local transcription', async (outcome) => {
  const { fetch, recorder } = microphone()
  const response = deferred<Response>()
  const aborted = vi.fn()
  fetch.mockImplementation(
    (_url, init) =>
      new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          aborted()
          reject(new Error('aborted'))
        })
        resolve(response.promise)
      }),
  )
  const { down, up, field } = setup()
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  recorder().emit('words ')
  up()
  await vi.waitFor(() => {
    expect(fetch).toHaveBeenCalledOnce()
  })
  await act(() => vi.advanceTimersByTimeAsync(75000))
  expect(aborted).not.toHaveBeenCalled()
  expect(mocks.run).not.toHaveBeenCalled()
  if (outcome === 'escape') fireEvent.keyDown(field, { key: 'Escape' })
  if (outcome === 'timeout') await act(() => vi.advanceTimersByTimeAsync(225000))
  await act(async () => {
    response.resolve(
      outcome === 'busy'
        ? Response.json({ error: 'Transcriber busy' }, { status: 400 })
        : Response.json({ text: 'Hej!' }),
    )
    await response.promise
  })
  if (outcome === 'slow') {
    expect(mocks.run).toHaveBeenCalledExactlyOnceWith('/api/voice-message', { id: '1', session: 'abc', text: 'Hej!' })
    return
  }
  expect(mocks.run).not.toHaveBeenCalled()
  if (outcome === 'escape') {
    expect(aborted).toHaveBeenCalledOnce()
    expect(createURL).not.toHaveBeenCalled()
    return
  }
  expect(screen.getByRole('status')).toHaveTextContent(outcome === 'busy' ? 'Transcriber busy' : 'no answer in 300 s')
  fetch.mockResolvedValue(Response.json({ text: 'Recovered' }))
  vi.useRealTimers()
  fireEvent.click(screen.getByText('Transcribe without sending'))
  expect(await screen.findByLabelText('Recovered transcript')).toHaveValue('Recovered')
  expect(fetch.mock.calls[1]?.[1]?.body).toBe(fetch.mock.calls[0]?.[1]?.body)
  expect(mocks.run).not.toHaveBeenCalled()
})
it.each(['oversize', 'delivery unknown'])(
  'keeps the entire transcript separate from the draft on %s',
  async (reason) => {
    const text = reason === 'oversize' ? 'x'.repeat(8001) : 'Send the report'
    transcript(() => Promise.resolve(text))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    mocks.run.mockResolvedValue({ ok: false, problem: 'Delivery unknown' })
    const { field, down, up } = setup()
    field.value = 'draft'
    down()
    await act(() => vi.advanceTimersByTimeAsync(146000))
    await act(async () => {
      up()
      up()
      await Promise.resolve()
    })
    expect(confirm).toHaveBeenCalledTimes(reason === 'oversize' ? 0 : 1)
    expect(mocks.run).toHaveBeenCalledTimes(reason === 'oversize' ? 0 : 1)
    expect(screen.getByLabelText('Recovered transcript')).toHaveValue(text)
    expect(field.value).toBe('draft')
    expect(createURL).not.toHaveBeenCalled()
  },
)

it.each(['discard', 'session', 'Escape'])('drops an interrupted recording during recovery on %s', async (action) => {
  const { track, recorder } = microphone()
  const { page, down, up } = setup()
  const delayed = deferred<string>()
  vi.mocked(transcribeRecording).mockReturnValue(delayed.promise)
  down()
  await act(() => vi.advanceTimersByTimeAsync(350))
  recorder().emit('held ')
  await act(async () => {
    track.dispatchEvent(new Event('ended'))
    await Promise.resolve()
  })
  up()
  const retry = screen.getByText('Transcribe without sending')
  retry.focus()
  fireEvent.click(retry)
  fireEvent.click(retry)
  expect(transcribeRecording).toHaveBeenCalledOnce()
  const signal = vi.mocked(transcribeRecording).mock.calls[0]?.[1]
  expect(signal?.aborted).toBe(false)
  if (action === 'session') page.rerender(view('1', 'Same tab', 'changed'))
  if (action === 'discard') fireEvent.click(screen.getByText('Discard'))
  if (action === 'Escape') fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
  expect(signal?.aborted).toBe(true)
  await act(async () => {
    delayed.resolve('Hej!')
    await delayed.promise
  })
  expect(revokeURL).toHaveBeenCalledOnce()
  expect(screen.queryByLabelText('Speech recovery')).toBeNull()
  expect(mocks.run).not.toHaveBeenCalled()
})
it.each(['Please run the tests.', 'Ta bort den.'])(
  'confirms the whole long hold with a draft before sending %s',
  async (text) => {
    const { recorder, fetch } = microphone()
    fetch.mockResolvedValue(Response.json({ text }))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { down, up, field, page } = setup()
    field.value = 'unsent'
    down()
    await act(() => vi.advanceTimersByTimeAsync(350))
    recorder().emit('begin')
    await act(() => vi.advanceTimersByTimeAsync(146000))
    page.rerender(view('1', 'Renamed'))
    vi.useRealTimers()
    up()
    await screen.findByText('Queued')
    expect(confirm).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('#1 Renamed?\n\n' + text))
    expect(field.value).toBe('unsent')
    expect(mocks.run).toHaveBeenCalledExactlyOnceWith('/api/voice-message', { id: '1', session: 'abc', text })
  },
)

it.each(['escape', 'switch', 'session'])(
  'drops live long speech on %s and ignores a late recorder error',
  async (reason) => {
    const { recorder, track, fetch } = microphone()
    const { down, up, field, page } = setup()
    down()
    await act(() => vi.advanceTimersByTimeAsync(350))
    recorder().emit('private')
    await act(() => vi.advanceTimersByTimeAsync(146000))
    if (reason === 'escape') fireEvent.keyDown(field, { key: 'Escape' })
    else page.rerender(reason === 'switch' ? view('2') : view('1', 'Agent', 'different'))
    recorder().onerror?.()
    up()
    await act(() => vi.advanceTimersByTimeAsync(300000))
    expect(track.stop).toHaveBeenCalledOnce()
    expect(createURL).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
    expect(mocks.run).not.toHaveBeenCalled()
  },
)
