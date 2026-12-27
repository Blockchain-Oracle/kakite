'use client'

import { ChevronDown } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { TextButton } from '../components/button'
import { ABOVE_BAR, bringIn } from '../hooks/bring-in'

type MoreKeyProps = { name: string; isOpen: boolean; /** The id of what it opens. */ opens: string; onPress: () => void; className?: string }

/** Everything that isn't needed every time stands behind this one word, right under it. */
export const MoreKey = ({ name, isOpen, opens, onPress, className = '' }: MoreKeyProps) => (
  <TextButton onClick={onPress} aria-expanded={isOpen} aria-controls={opens} className={className}>
    {name} <ChevronDown aria-hidden className={`size-4.5 transition-[rotate] duration-touch motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
  </TextButton>
)

/** What the word opens. On a phone it comes up from behind the bar, so it's brought into sight. */
export function MoreBox({ id, children }: { id: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => bringIn(box.current), [])
  return (
    <div ref={box} id={id} className={`${ABOVE_BAR} words-and-links mt-3 animate-arrive border-t border-line pt-2.5 text-ink`}>
      {children}
    </div>
  )
}
