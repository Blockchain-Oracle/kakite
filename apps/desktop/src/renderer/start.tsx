import { type ReactNode, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

export function show(screen: ReactNode) {
  const root = document.querySelector('#root')
  if (!root) throw new Error('missing #root')
  createRoot(root).render(<StrictMode>{screen}</StrictMode>)
}
