import 'react'

declare module 'react' {
  /** CSS custom properties in inline styles (`style={{ '--acc': hex }}`). */
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined
  }
}
