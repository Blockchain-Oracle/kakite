import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Instruction, Words } from './instruction.tsx'
import type { Representative } from './prompts.ts'

type StageProps = {
  words: string
  mine?: boolean
  page?: boolean
  once?: boolean
  ownsCamera?: boolean
  represents?: Representative | undefined
  back?: (() => void) | undefined
  finish?: (() => void) | undefined
  between?: (i: number) => void
  actions?: ReactNode
  children?: ReactNode
  top?: ReactNode
}

export function Stage({
  words,
  mine,
  page,
  once,
  represents,
  back,
  finish,
  between,
  actions,
  children,
  top,
  ownsCamera,
}: StageProps) {
  const [duration, seconds] = useState(0)
  const heading = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (document.activeElement === document.body) heading.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [])
  const delay = mine ? 1 : duration ? Math.min(1.1, duration * 0.55) : 0.25
  return (
    <div
      className="minute-room"
      data-turn={mine ? 'you' : page ? 'page' : 'they'}
      style={{ '--after': delay + 's' } as CSSProperties}
    >
      {back && (
        <button className="backto" onClick={back}>
          <ChevronLeft aria-hidden />
          Back
        </button>
      )}
      {top}
      {!mine && !ownsCamera && (
        <Instruction
          key={words}
          words={words}
          once={!!once}
          duration={seconds}
          represents={represents}
          between={between}
          finished={finish}
        />
      )}
      <div className="fm-talk">
        <div className="fm-lines" ref={heading} aria-live="polite">
          <Words key={words} words={words} mine={!!mine} duration={duration} />
        </div>
        <div className="fm-under">{children}</div>
      </div>
      {actions}
    </div>
  )
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="fm-acts">{children}</div>
}
