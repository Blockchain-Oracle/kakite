// What a sentence turned into: its picture, what it is, one line about it, and the arrow that takes it back. The same for a flight, an alarm and a timer, on black and on paper.
import { Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'

export function Thing({
  picture,
  says,
  small,
  undo,
  children,
}: {
  picture: ReactNode
  says: string
  small?: string | undefined
  undo?: (() => void) | undefined
  /** What else can be pressed in its line. */ children?: ReactNode
}) {
  return (
    <div className="thing">
      <span className="thing-picture">{picture}</span>
      <span className="thing-says">
        <b>{says}</b>
        {small && <small>{small}</small>}
      </span>
      {children}
      {undo && (
        <button type="button" className="thing-back" aria-label={`Undo: ${says}`} title="Undo" onClick={undo}>
          <Undo2 size={23} aria-hidden />
        </button>
      )}
    </div>
  )
}
