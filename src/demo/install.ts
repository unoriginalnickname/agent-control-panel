import { DEMO_DRIVERS } from '../config'
import { DemoServer, type PluginManifest } from './server'

/** A little latency, so loading states show as they do against a real server. */
const LATENCY_MS = { min: 80, max: 260 }

/** The plug-in folders under public/ that get a tab of their own. A real server finds these on disk. */
const PLUGIN_FOLDERS = ['demo/example-plugin/']

const wait = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })

function apiPath(input: RequestInfo | URL, origin: string): string | null {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const url = new URL(raw, origin)
  return url.origin === origin && url.pathname.startsWith('/api/') ? url.pathname + url.search : null
}

async function bodyOf(init: RequestInit | undefined): Promise<unknown> {
  const raw = init?.body
  if (typeof raw !== 'string' || !raw) return undefined
  await Promise.resolve()
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}

async function loadPlugins(server: DemoServer, base: string, network: typeof fetch) {
  for (const folder of PLUGIN_FOLDERS) {
    try {
      const reply = await network(new URL(`${folder}plugin.json`, base))
      server.addPlugin(folder, (await reply.json()) as PluginManifest)
    } catch {
      // A folder with no readable manifest gets no tab; the rest of the demo carries on.
    }
  }
}

/**
 * Demo mode: answers every `/api/*` request in the page itself (DemoServer), so the static build runs with no
 * backend. Any other request goes to the network as usual. Also hands the stand-in plug-in pages their bridge.
 */
export function installDemo(win: Window & typeof globalThis, now = Date.now()): DemoServer {
  const base = new URL(import.meta.env.BASE_URL, win.location.href).href
  const server = new DemoServer(now, base, { drivers: DEMO_DRIVERS })
  const network = win.fetch.bind(win)
  const origin = win.location.origin
  let plugins: Promise<void> | undefined
  win.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = apiPath(input, origin)
    if (path === null) return network(input, init)
    const method = (init?.method ?? 'GET').toUpperCase()
    const body = await bodyOf(init)
    await wait(LATENCY_MS.min + Math.random() * (LATENCY_MS.max - LATENCY_MS.min))
    if (path === '/api/plugins') await (plugins ??= loadPlugins(server, base, network))
    const reply = server.handle(method, path, body)
    return new Response(JSON.stringify(reply.body), {
      status: reply.status,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  win.acpDemo = server.bridge()
  return server
}
