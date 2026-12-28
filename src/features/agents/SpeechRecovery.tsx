import { useEffect, useRef, useState } from 'react'
import { maxUpload, transcribeRecording } from './captureSpeech'

// Recovery deliberately has no delivery path. Keep a single result in this
// session's field until discarded, replaced by a new recording or unmounted.
export function SpeechRecovery({ value, discard }: { value: Blob | string; discard: () => void }) {
  const player = useRef<HTMLAudioElement>(null)
  const pending = useRef<AbortController | null>(null)
  const [text, setText] = useState(typeof value === 'string' ? value : '')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const audio = player.current
    if (!audio || typeof value === 'string') return
    const url = URL.createObjectURL(value)
    audio.src = url
    return () => {
      pending.current?.abort()
      if (!audio.paused) audio.pause()
      audio.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }, [value])
  async function recover(blob: Blob) {
    const ctrl = new AbortController()
    pending.current = ctrl
    setBusy(true)
    setProblem('')
    try {
      const result = await transcribeRecording(blob, ctrl.signal)
      if (!ctrl.signal.aborted) setText(result)
    } catch (error) {
      if (!ctrl.signal.aborted) setProblem(error instanceof Error ? error.message : 'Transcription failed')
    } finally {
      if (!ctrl.signal.aborted) setBusy(false)
    }
  }
  return (
    <section
      aria-label="Speech recovery"
      onKeyDownCapture={(e) => {
        if (e.key === 'Escape') discard()
      }}
    >
      {typeof value === 'string' ? (
        'Transcript kept here. Check delivery before repeating.'
      ) : (
        <>
          Nothing sent. Recording may be incomplete.
          {/* This is the user's own recording. A transcript is available below when recognition succeeds. */}
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio aria-label="Captured speech" controls controlsList="nodownload" ref={player} />
          {!text &&
            (value.size > maxUpload ? (
              'Too large to transcribe. Listen here.'
            ) : (
              <button
                type="button"
                aria-disabled={busy}
                onClick={() => {
                  // Keep focus here for Escape while the request is pending.
                  if (!busy) void recover(value)
                }}
              >
                {busy ? 'Transcribing locally…' : 'Transcribe without sending'}
              </button>
            ))}
          {problem && <span role="alert">{problem}</span>}
        </>
      )}
      {text && <textarea aria-label="Recovered transcript" readOnly rows={4} value={text} />}
      <small>Cleared when you record again, hide this field or switch sessions.</small>
      <button type="button" onClick={discard}>
        Discard
      </button>
    </section>
  )
}
