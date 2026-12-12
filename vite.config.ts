/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// `npm run dev` runs the demo (the API is answered in the page). To use a real server instead:
// VITE_LIVE_API=1 API_TARGET=<its address> npm run dev
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, '.', '').API_TARGET
  return {
    plugins: [react()],
    base: './',
    ...(target && { server: { proxy: { '/api': target } } }),
    test: {
      environment: 'jsdom',
      setupFiles: ['./test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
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
