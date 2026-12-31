import { ChevronLeft } from 'lucide-react'
import { Go } from '../parts/which-window.tsx'

export type From = 'home' | 'library'
export const Back = ({ to }: { to: From }) => (
  <header className="head">
    <Go className="back" to={[to]}>
      <ChevronLeft size={20} aria-hidden />
      {to === 'home' ? 'Home' : 'Library'}
    </Go>
  </header>
)
