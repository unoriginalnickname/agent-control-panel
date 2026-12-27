import { transcribe } from '../../api/client'

/** One gesture owns its stream until release, cancellation or failure. */
export function captureSpeech(signal: AbortSignal, status: (text: string) => void, failed: () => void) {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  document.querySelectorAll('audio').forEach((player) => {
    player.pause()
  })
  status('Opening microphone…')
  let recorder: MediaRecorder | undefined
  const chunks: Blob[] = []
  const stop = () => {
    if (recorder?.state === 'recording') recorder.stop()
    recorder?.stream.getTracks().forEach((track) => {
      track.stop()
    })
  }
  signal.addEventListener('abort', stop, { once: true })
  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    try {
      if (signal.aborted) return
      recorder = new MediaRecorder(stream)
      recorder.ondataavailable = (event) => chunks.push(event.data)
      recorder.onerror = failed
      stream.getAudioTracks().forEach((track) => {
        track.addEventListener('ended', failed)
      })
      recorder.start()
      status('● Recording · release to send')
    } finally {
      if (!recorder || signal.aborted)
        stream.getTracks().forEach((track) => {
          track.stop()
        })
    }
  }
  void start().catch(failed)
  return async () => {
    if (recorder?.state !== 'recording') throw new Error('Microphone was not ready')
    const done = new Promise<void>((resolve) =>
      recorder?.addEventListener(
        'stop',
        () => {
          resolve()
        },
        { once: true },
      ),
    )
    stop()
    await done
    signal.throwIfAborted()
    const blob = new Blob(chunks)
    if (!blob.size || blob.size > 2000000) throw new Error('Empty or oversized recording')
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
    return transcribe(audio, signal)
  }
}
