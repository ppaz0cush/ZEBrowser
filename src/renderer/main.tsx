import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/index.css'
import { App } from '@/app/App'
import { isDesktop } from '@/platform/bridge'
import { watchOverlayPortals } from '@/state/overlay'

const root = document.getElementById('root')!
if (isDesktop) watchOverlayPortals(root)

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
