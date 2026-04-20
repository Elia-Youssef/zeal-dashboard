/**
 * main.tsx — React entry point. Boots the app into the #root element.
 * StrictMode double-invokes renders in dev (not prod) to surface side-effect
 * bugs. If you see components mounting twice during `npm run dev`, that's why.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
