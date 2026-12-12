/** A 2D context that accepts every call and records the method names (canvas drawing code runs without a canvas). */
export function fakeContext(): { ctx: CanvasRenderingContext2D; calls: string[] } {
  const calls: string[] = []
  const gradient = { addColorStop: () => undefined }
  const target: Record<string, unknown> = {}
  const ctx = new Proxy(target, {
    get(target, key: string) {
      if (key in target) return target[key]
      return () => {
        calls.push(key)
        return key.startsWith('create') ? gradient : undefined
      }
    },
    set(target, key: string, value: unknown) {
      target[key] = value
      return true
    },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}
