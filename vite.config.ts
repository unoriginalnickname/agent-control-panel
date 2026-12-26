/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * A live build copies the files at the top of public/ (the plug-in connector) but not public/demo, the demo's
 * stand-in pages.
 */
function publicWithoutDemo(): Plugin {
  let publicDir = ''
  return {
    name: 'public-without-demo',
    apply: 'build',
    config: () => ({ build: { copyPublicDir: false } }),
    configResolved(config) {
      publicDir = config.publicDir
    },
    async generateBundle() {
      for (const name of await this.fs.readdir(publicDir)) {
        const path = `${publicDir}/${name}`
        if ((await this.fs.stat(path)).isFile()) {
          this.emitFile({ type: 'asset', fileName: name, source: await this.fs.readFile(path) })
        }
      }
    },
  }
}

// `npm run dev` / `npm run build` give the demo (the API is answered in the page).
// `npm run dev:live` / `npm run build:live` (mode "live", .env.live) talk to a real server and leave the demo out;
// the dev server proxies /api to API_TARGET (set it in .env.live.local).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const live = env.VITE_LIVE_API === '1'
  const target = env.API_TARGET
  return {
    plugins: [react(), ...(live ? [publicWithoutDemo()] : [])],
    base: './',
    // three.js is fetched only when something 3D is shown; it ships as two files, kept apart so each stays small
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-core', test: /node_modules[\\/]three[\\/]build[\\/]three\.core/ },
              { name: 'three-webgl', test: /node_modules[\\/]three[\\/]build[\\/]three\.module/ },
            ],
          },
        },
      },
    },
    ...(target && { server: { proxy: { '/api': target } } }),
    test: {
      environment: 'jsdom',
      setupFiles: ['./test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      // a test that reads a stylesheet as text (?raw) gets its text; without this it is empty
      css: { include: [/\?raw$/] },
      restoreMocks: true,
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx', 'src/vite-env.d.ts'],
        reporter: ['text-summary', 'text'],
      },
    },
  }
})
