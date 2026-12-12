/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEFAULT_FOLDER?: string
  /** '1' = no demo data: /api goes to a real server (the dev server proxies it to API_TARGET). */
  readonly VITE_LIVE_API?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
