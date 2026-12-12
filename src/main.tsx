import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/600.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { installDemo } from './demo/install'
import { ErrorGuard } from './app/ErrorGuard'
import { applyTheme, savedTheme } from './features/theme/themes'
import { startTrace } from './features/trace/trace'
import './styles/hub.css'

// demo mode (the default): the API is answered in the page; VITE_LIVE_API=1 talks to a real server instead
if (import.meta.env.VITE_LIVE_API !== '1') installDemo(window)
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
