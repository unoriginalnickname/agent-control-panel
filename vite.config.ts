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
