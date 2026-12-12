/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The folder a new agent starts in when the server suggests none. */
  readonly VITE_DEFAULT_FOLDER?: string
  /** '1' = no demo data: /api goes to a real server (mode "live", .env.live; the dev server proxies it to API_TARGET). */
  readonly VITE_LIVE_API?: string
  /** The page title (index.html, and the alerts count "(3) <title>"); .env and .env.live set the defaults. */
  readonly VITE_TITLE: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
