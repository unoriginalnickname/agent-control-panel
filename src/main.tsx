import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/600.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { ErrorGuard } from './app/ErrorGuard'
import { applyTheme, savedTheme } from './features/theme/themes'
import { startTrace } from './features/trace/trace'
import './styles/index.css'

// Demo mode (the default) answers the API in the page. A live build (`npm run build:live`) talks to a real server and
// leaves the demo out: the condition is fixed at build time, so the import below is dropped from that bundle.
if (import.meta.env.VITE_LIVE_API !== '1') {
  const { installDemo } = await import('./demo/install')
  installDemo(window)
}
applyTheme(savedTheme())
startTrace()
const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <ErrorGuard>
      <App />
    </ErrorGuard>,
  )
}
