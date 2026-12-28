import { useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import { useChange } from '../../hooks/useChange'
import { captureSpeech, transcribeRecording } from './captureSpeech'
import { SpeechRecovery } from './SpeechRecovery'

interface Props {
  id: string
  session: string
  name: string
}

interface Gesture {
  ctrl: AbortController
  finish?: ReturnType<typeof captureSpeech>
  released?: boolean
  interrupted?: string
  audio?: Blob
}

export function VoiceInput({ id, session, name }: Props) {
  const fieldId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [status, show] = useState('')
  const [recovery, keep] = useState<Blob | string>()
  const change = useChange('voice-send')
  const run = change.run
  const confirmSend = useEffectEvent((text: string) => window.confirm('Send to #' + id + ' ' + name + '?\n\n' + text))
  useLayoutEffect(() => {
    if (!input.current) return
    const field = input.current
    let timer: number | undefined
    let current: Gesture | undefined
    let spaceHeld = false
    let sending = false
    let edits = 0
    const focused = () => document.activeElement === field && !document.hidden
    const cancel = (reason = 'Cancelled') => {
      if (!current) return
      clearTimeout(timer)
      current.ctrl.abort()
      current = undefined
      show(reason)
    }
    function interrupt(gesture: Gesture, reason: string) {
      if (current !== gesture) return
      gesture.interrupted ??= reason
      if (!gesture.released) void release(gesture)
      else if (gesture.audio) {
        keep(gesture.audio)
        cancel(reason)
      }
    }
    const lose = () => {
      if (current?.finish) interrupt(current, 'Focus lost')
      else cancel()
    }
    const edit = () => {
      edits++
      cancel()
    }
    async function send(text: string, draftRevision?: number) {
      sending = true
      show('Sending…')
      const result = await run<{ state: string }>('/api/voice-message', { id, session, text })
      sending = false
      if (result?.ok && draftRevision === edits) field.value = ''
      if (!result?.ok && draftRevision === undefined) keep(text)
      show(result?.ok ? (result.answer.state === 'sent' ? 'Sent' : 'Queued') : (result?.problem ?? 'Busy'))
    }
    async function release(gesture: Gesture) {
      gesture.released = true
      const { ctrl, finish } = gesture
      if (!finish) return
      show(gesture.interrupted ?? 'Transcribing locally… Esc to cancel')
      try {
        const audio = await finish()
        if (current !== gesture) return
        gesture.audio = audio
        if (gesture.interrupted) {
          keep(audio)
          cancel(gesture.interrupted)
          return
        }
        const text = await transcribeRecording(audio, ctrl.signal)
        if (ctrl.signal.aborted) return
        if (text.length > 8000) {
          keep(text)
          cancel('Over 8,000 characters · split the transcript before sending')
          return
        }
        if (!focused()) {
          keep(text)
          cancel('Focus lost')
          return
        }
        if (field.value.trim() || !routineSpeech(text)) {
          if (!confirmSend(text + '\n\nYour typed draft stays here.')) return
        }
        if (current !== gesture || !focused()) return
        cancel()
        await send(text)
      } catch (error) {
        if (!ctrl.signal.aborted) {
          keep(gesture.audio)
          cancel(gesture.interrupted ?? (error instanceof Error ? error.message : 'Recording failed'))
        }
      } finally {
        if (current === gesture) cancel()
      }
    }
    function tap() {
      cancel('')
      field.setRangeText(' ', field.selectionStart ?? 0, field.selectionEnd ?? 0, 'end')
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }
    function down(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        cancel()
        keep(undefined)
        return
      }
      // An interruption can finish the recording before the physical key comes up.
      if (e.code === 'Space' && !e.repeat) spaceHeld = false
      if (e.code === 'Space' && e.repeat && spaceHeld) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
      // Focus navigation (including Shift+Tab and Alt+Tab) fires keydown before blur.
      if (current?.finish && ['Tab', 'Shift', 'Alt', 'Control', 'Meta', 'F6'].includes(e.key)) return
      if (e.code !== 'Space' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) {
        if (current && !current.finish) tap()
        else cancel()
        if (e.key === 'Enter' && !e.isComposing && !e.repeat && !sending && field.value.trim()) {
          const text = field.value.trim()
          if (confirmSend(text)) {
            void send(text, edits)
          }
        }
        return
      }
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat || (current && !current.released)) return
      spaceHeld = true
      cancel('')
      const gesture: Gesture = { ctrl: new AbortController() }
      current = gesture
      timer = window.setTimeout(() => {
        if (sending) {
          cancel('Still sending')
          return
        }
        keep(undefined)
        gesture.finish = captureSpeech(gesture.ctrl.signal, show, (reason) => {
          interrupt(gesture, reason)
        })
      }, 350)
    }
    function up(e: KeyboardEvent) {
      if (e.code !== 'Space' || !current) return
      e.preventDefault()
      e.stopPropagation()
      if (current.released) return
      if (!current.finish) tap()
      else void release(current)
    }
    // Tab can move keyup to another element. Only the field handles submission.
    function clearHeld(e: KeyboardEvent) {
      if (e.code === 'Space') spaceHeld = false
    }
    window.addEventListener('keyup', clearHeld, true)
    field.addEventListener('keydown', down)
    field.addEventListener('keyup', up)
    field.addEventListener('blur', lose)
    field.addEventListener('input', edit)
    window.addEventListener('blur', lose)
    document.addEventListener('visibilitychange', lose)
    return () => {
      cancel()
      window.removeEventListener('keyup', clearHeld, true)
      field.removeEventListener('keydown', down)
      field.removeEventListener('keyup', up)
      field.removeEventListener('blur', lose)
      field.removeEventListener('input', edit)
      window.removeEventListener('blur', lose)
      document.removeEventListener('visibilitychange', lose)
    }
  }, [id, session, run])
  return (
    <div className="voice-input">
      <label htmlFor={fieldId}>Talk to #{id}</label>
      <input
        id={fieldId}
        ref={input}
        aria-label={'Talk to ' + name}
        placeholder="Hold Space to speak"
        maxLength={8000}
      />
      <span role="status">{status}</span>
      {recovery && (
        <SpeechRecovery
          value={recovery}
          discard={() => {
            keep(undefined)
            show('Discarded')
          }}
        />
      )}
    </div>
  )
}

// Only routine prompts bypass review. Unknown orders in either language need a click.
function routineSpeech(text: string) {
  return /^(hello|hi|hej|thanks|thank you|tack|(?:please )?run (?:the )?tests|kör testerna|what('s| is) (your |the )?(status|progress)|how('s| is) it going|what are you doing|hur går det( för dig)?|vad gör du|vad är (din )?status)[?.!]?$/iu.test(
    text,
  )
}
