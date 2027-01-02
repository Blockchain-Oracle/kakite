// What a sentence turned into: its picture, what it is, one line about it, and the arrow that takes it back. The same for a flight, an alarm and a timer, on black and on paper.
import { ExternalLink, Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'

type Its = {
  picture: ReactNode
  says: string
  small?: string | undefined
  /** Where the thing itself is. Its name leads there. */ link?: string | undefined
  /** `missed`: it isn't there, so its picture is only an outline. `gone`: it was, and was taken back. */
  is?: 'missed' | 'gone' | undefined
  undo?: (() => void) | undefined
  /** What its words lead to, here. */ opens?: (() => void) | undefined
  /** What else can be pressed in its line. */ children?: ReactNode
}
export function Thing({ picture, says, small, link, opens, is, undo, children }: Its) {
  const its = (
    <>
      <b dir="auto">
        {says}
        {link && <ExternalLink size={16} aria-hidden />}
      </b>
      {small && <small>{small}</small>}
    </>
  )
  return (
    <div className="thing" data-is={is}>
      <span className="thing-picture">{picture}</span>
      {link ? (
        <a className="thing-says" href={link} target="_blank" rel="noreferrer" aria-label={`Open “${says}”`}>
          {its}
        </a>
      ) : opens ? (
        <button type="button" className="thing-says" aria-label={`Open “${says}”`} onClick={opens}>
          {its}
        </button>
      ) : (
        <span className="thing-says">{its}</span>
      )}
      {children}
      {undo && (
        <button type="button" className="thing-back" aria-label={`Undo: ${says}`} title="Undo" onClick={undo}>
          <Undo2 size={23} aria-hidden />
        </button>
      )}
    </div>
  )
}
