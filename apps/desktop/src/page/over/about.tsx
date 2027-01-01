// What "this" is right now: the words they selected, or what they drew round. They can say it isn't about that.
import { shortly } from '@kakite/core/kept/thing'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Selected } from '../../contract.ts'

export const AboutWords = ({ words, isCut, drop }: Selected & { drop: () => void }) => (
  <About drop={drop}>
    {isCut ? 'About the first part of' : 'About'} “{shortly(words)}”
  </About>
)
export function About({ children, drop }: { children: ReactNode; drop: () => void }) {
  return (
    <p className="about">
      <span className="line" dir="auto">
        {children}
      </span>
      <button type="button" className="shuts" aria-label="It isn’t about this" onClick={drop}>
        <X size={17} aria-hidden />
      </button>
    </p>
  )
}
