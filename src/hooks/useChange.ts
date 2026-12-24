import { useCallback, useEffect, useEffectEvent, useSyncExternalStore } from 'react'
import { post } from '../api/client'
import { errorText } from '../lib/errors'

/** Where a change is: sent and not answered (`busy`), and longer than an answer should take (`waiting`). */
export interface ChangeState {
  busy: boolean
  /** No answer came in time. It is not known what became of it, and the server is asked until it says. */
  waiting: boolean
  /** Why the last one was not done, until the next is sent. */
  problem: string | null
}

export type Outcome<T> =
  | { ok: true; answer: T }
  /** `seen`: something on the page still shows this change, so its `problem` is read there. */
  | { ok: false; problem: string; seen: boolean }

export interface Change extends ChangeState {
  /** Sends one change. Null, and nothing is sent, while one under this name is on its way. Never rejects. */
  run: <T>(url: string, body: unknown) => Promise<Outcome<T> | null>
}

const IDLE: ChangeState = { busy: false, waiting: false, problem: null }

// outside React: what is on its way stays known when the sheet that sent it is closed
const states = new Map<string, ChangeState>()
const readers = new Set<() => void>()
/** What each mounted useChange does when a change under its name is done. */
const onDones = new Map<string, Set<() => void>>()

function put(name: string, state: ChangeState) {
  if (state === IDLE) states.delete(name)
  else states.set(name, state)
  for (const read of readers) read()
}

function subscribe(read: () => void) {
  readers.add(read)
  return () => {
    readers.delete(read)
  }
}

async function send<T>(name: string, url: string, body: unknown): Promise<Outcome<T> | null> {
  if (states.get(name)?.busy) return null
  put(name, { busy: true, waiting: false, problem: null })
  try {
    const answer = await post<T>(url, body, () => {
      put(name, { busy: true, waiting: true, problem: null })
    })
    put(name, IDLE)
    for (const done of [...(onDones.get(name) ?? [])]) done()
    return { ok: true, answer }
  } catch (e) {
    const problem = errorText(e)
    const seen = onDones.has(name)
    put(name, seen ? { busy: false, waiting: false, problem } : IDLE)
    return { ok: false, problem, seen }
  }
}

/**
 * The one way the page changes something on the server: one at a time per `name`, and "no answer" is never taken for
 * "not done" (see post()). The name says what is changed; whoever uses the same name sees the same change, also a
 * sheet that was closed and opened again. `onDone` runs in each of them when the change is done.
 */
export function useChange(name: string, onDone?: () => void): Change {
  const state = useSyncExternalStore(subscribe, () => states.get(name) ?? IDLE)
  const done = useEffectEvent(() => onDone?.())
  useEffect(() => {
    const mine = () => {
      done()
    }
    const all = onDones.get(name) ?? new Set()
    onDones.set(name, all.add(mine))
    return () => {
      all.delete(mine)
      if (all.size) return
      onDones.delete(name)
      if (states.get(name)?.problem) put(name, IDLE) // read by nobody any more
    }
  }, [name])
  const run = useCallback(<T>(url: string, body: unknown): Promise<Outcome<T> | null> => send(name, url, body), [name])
  return { ...state, run }
}
