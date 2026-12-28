import { transcribe } from '../../api/client'

// One recording, including the final dataavailable sent just before stop. The
// timeslice lets us count bytes. Individual slices need not be decodable.
export const maxUpload = 8_000_000
const byteLimit = 6_000_000 // leave room for the last slice
const duration = 300_000

export function captureSpeech(
  signal: AbortSignal,
  status: (text: string) => void,
  interrupt: (reason: string) => void,
) {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  document.querySelectorAll('audio').forEach((player) => {
    player.pause()
  })
  status('Opening microphone…')
  let recorder: MediaRecorder | undefined
  let started = 0
  let bytes = 0
  let stopping = false
  let limit: number | undefined
  let warning: number | undefined
  let flush: number | undefined
  const chunks: Blob[] = []
  let complete!: () => void
  const done = new Promise<void>((resolve) => {
    complete = resolve
  })

  function stop() {
    if (stopping) return
    stopping = true
    clearTimeout(limit)
    clearTimeout(warning)
    if (!recorder) return
    try {
      if (recorder.state === 'recording' || recorder.state === 'paused') recorder.stop()
    } catch {
      if (!signal.aborted) interrupt('Recording did not finish')
      complete()
    }
    recorder.stream.getTracks().forEach((track) => {
      track.stop()
    })
  }
  signal.addEventListener(
    'abort',
    () => {
      stop()
      chunks.length = 0
      clearTimeout(flush)
      complete()
    },
    { once: true },
  )

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    if (signal.aborted || stopping) {
      stream.getTracks().forEach((track) => {
        track.stop()
      })
      return
    }
    try {
      recorder = new MediaRecorder(stream, { audioBitsPerSecond: 64000 })
    } catch (error) {
      stream.getTracks().forEach((track) => {
        track.stop()
      })
      throw error
    }
    recorder.ondataavailable = (event) => {
      if (signal.aborted) return
      chunks.push(event.data)
      bytes += event.data.size
      if (bytes >= byteLimit) interrupt('Recording size limit reached')
    }
    recorder.onerror = () => {
      interrupt('Recording interrupted')
    }
    recorder.onpause = () => {
      interrupt('Recording paused')
    }
    recorder.addEventListener(
      'stop',
      () => {
        if (!stopping) interrupt('Recording interrupted')
        clearTimeout(flush)
        complete()
      },
      { once: true },
    )
    stream.getAudioTracks().forEach((track) => {
      const lost = () => {
        if (!stopping) interrupt('Microphone interrupted')
      }
      track.addEventListener('ended', lost)
      track.addEventListener('mute', lost)
    })
    recorder.start(1000)
    started = performance.now()
    status('● Recording · release to send')
    warning = window.setTimeout(() => {
      status('● Recording · 30 seconds left')
    }, duration - 30000)
    limit = window.setTimeout(() => {
      interrupt('5 minute limit reached')
    }, duration)
  }
  void start().catch(() => {
    complete()
    interrupt('Microphone unavailable')
  })

  return async () => {
    if (!recorder) throw new Error('Microphone was not ready')
    // A suspended page can deliver keyup before the limit timer or the track event.
    if (performance.now() - started >= duration) interrupt('5 minute limit reached')
    if (
      recorder.state !== 'recording' ||
      recorder.stream.getAudioTracks().some((t) => t.readyState === 'ended' || t.muted)
    )
      interrupt('Recording interrupted')
    flush = window.setTimeout(() => {
      interrupt('Recording did not finish')
      complete()
    }, 5000)
    stop()
    await done
    signal.throwIfAborted()
    const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || '' })
    if (!blob.size) throw new Error('No audio captured')
    return blob
  }
}

export async function transcribeRecording(blob: Blob, signal: AbortSignal) {
  if (blob.size > maxUpload) throw new Error('Recording too large for transcription')
  const audio = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? (reader.result.split(',')[1] ?? '') : '')
    }
    reader.onerror = () => {
      reject(new Error('Cannot read recording'))
    }
    reader.readAsDataURL(blob)
  })
  signal.throwIfAborted()
  return transcribe(audio, signal)
}
