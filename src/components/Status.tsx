import type { ReactNode } from 'react'
import type { Tone } from '../api/types'

/** A one-line state message with a coloured dot: `<Status tone="alarm">The server did not answer</Status>`. */
export function Status({
  tone,
  className,
  role,
  children,
}: {
  tone: Tone
  className?: string
  role?: 'status' | 'alert'
  children: ReactNode
}) {
  return (
    <div className={`${className ? `${className} ` : ''}status ${tone}`} role={role}>
      <span className="dot" />
      {children}
    </div>
  )
}
