import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useChange } from '../../hooks/useChange'
import { captureSpeech } from './captureSpeech'

interface Props {
  id: string
  session: string
  name: string
}

export function VoiceInput({ id, session, name }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [status, show] = useState('')
  const change = useChange('voice-send')
  const run = change.run
  const confirmSend = useEffectEvent((text: string) => window.confirm('Send to #' + id + ' ' + name + '?\n\n' + text))
  useLayoutEffect(() => {
    if (!input.current) return
    const field = input.current
    let timer: number | undefined
    let current: AbortController | undefined
    let finish: (() => Promise<string>) | undefined
    let sending = false
    let released = false
    let edits = 0
    const cancel = (reason = 'Cancelled') => {
      if (!current) return
      clearTimeout(timer)
      current.abort()
      current = undefined
      finish = undefined
      show(reason)
    }
    const lose = () => {
      cancel()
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
      show(result?.ok ? (result.answer.state === 'sent' ? 'Sent' : 'Queued') : (result?.problem ?? 'Busy'))
    }
    async function release(ctrl: AbortController, read: () => Promise<string>) {
      show('Transcribing locally…')
      try {
        const text = await read()
        if (ctrl.signal.aborted) return
        if (field.value.trim() || !routineSpeech(text)) {
          if (!confirmSend(text + '\n\nYour typed draft stays here.')) return
        }
        if (ctrl !== current || document.activeElement !== field || document.hidden) return
        cancel()
        await send(text)
      } catch (error) {
        if (!ctrl.signal.aborted) cancel(error instanceof Error ? error.message : 'Recording failed')
      } finally {
        if (current === ctrl) cancel()
      }
    }
    function tap() {
      cancel('')
      field.setRangeText(' ', field.selectionStart ?? 0, field.selectionEnd ?? 0, 'end')
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }
    function down(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        lose()
        return
      }
      if (e.code !== 'Space' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) {
        if (current && !finish && !released) tap()
        else lose()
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
      if (e.repeat || (current && !released)) return
      cancel('')
      released = false
      const ctrl = (current = new AbortController())
      timer = window.setTimeout(() => {
        if (sending) {
          cancel('Still sending')
          return
        }
        finish = captureSpeech(ctrl.signal, show, () => {
          if (current === ctrl) cancel('Microphone unavailable')
        })
        timer = window.setTimeout(() => {
          cancel('Recording timed out')
        }, 45000)
      }, 350)
    }
    function up(e: KeyboardEvent) {
      if (e.code !== 'Space' || !current) return
      e.preventDefault()
      e.stopPropagation()
      if (released) return
      released = true
      if (!finish) tap()
      else {
        const read = finish
        finish = undefined
        clearTimeout(timer)
        timer = window.setTimeout(() => {
          cancel('Transcription timed out')
        }, 60000)
        void release(current, read)
      }
    }
    field.addEventListener('keydown', down)
    field.addEventListener('keyup', up)
    field.addEventListener('blur', lose)
    field.addEventListener('input', edit)
    window.addEventListener('blur', lose)
    document.addEventListener('visibilitychange', lose)
    return () => {
      lose()
      field.removeEventListener('keydown', down)
      field.removeEventListener('keyup', up)
      field.removeEventListener('blur', lose)
      field.removeEventListener('input', edit)
      window.removeEventListener('blur', lose)
      document.removeEventListener('visibilitychange', lose)
    }
  }, [id, session, run])
  return (
    <label className="voice-input">
      Talk to #{id}
      <input ref={input} aria-label={'Talk to ' + name} placeholder="Hold Space to speak" maxLength={8000} />
      <span role="status">{status}</span>
    </label>
  )
}

// Only routine prompts bypass review. Unknown orders in either language need a click.
function routineSpeech(text: string) {
  return /^(hello|hi|hej|thanks|thank you|tack|(?:please )?run (?:the )?tests|kör testerna|what('s| is) (your |the )?(status|progress)|how('s| is) it going|what are you doing|hur går det( för dig)?|vad gör du|vad är (din )?status)[?.!]?$/iu.test(
    text,
  )
}
