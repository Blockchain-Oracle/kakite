import { Fragment, useEffect, useState } from 'react'
import { reduced } from './instruction.tsx'
import { useAdvance } from './journey.ts'

// Light up the actual shortcut. Unlabelled keys give the same sense of
// position as the prototype. Other combinations use their own names.
const highlightMs = 500
const explanationMs = 2800
export function Keyboard({ names, down }: { names: string[]; down: boolean }) {
  return (
    <div className="fm-keys" data-pressed={down}>
      <i aria-hidden />
      <i aria-hidden />
      {names.map((name, index) => (
        <Fragment key={index}>
          {index > 0 && /^space$/i.test(name) && <i aria-hidden />}
          <kbd data-space={/^space$/i.test(name)}>{name}</kbd>
        </Fragment>
      ))}
      <i aria-hidden />
      <i aria-hidden />
    </div>
  )
}

export function ShortcutHeard({ names, next }: { names: string[]; next: () => void }) {
  const [down, hold] = useState(true)
  useAdvance(down ? highlightMs : explanationMs, () => {
    if (down) hold(false)
    else next()
  })
  return <Keyboard names={names} down={down} />
}

const notesWaitMs = 1300,
  wordMs = 150
export function WritingExample({ words }: { words: string }) {
  const [shown, show] = useState(() => (reduced() ? words : ''))
  useEffect(() => {
    const pieces = words.trim().split(/\s+/)
    if (reduced()) return
    let index = 0
    const advance = () => {
      show(pieces.slice(0, ++index).join(' '))
      if (index < pieces.length) timer = setTimeout(advance, wordMs)
    }
    let timer = setTimeout(advance, notesWaitMs)
    return () => clearTimeout(timer)
  }, [words])
  return (
    <div className="fm-pair" aria-label="Example of typing in Notes">
      <div className="fm-paper">
        <header>
          <img src="/first/mac-notes.webp" alt="" />
          Notes
        </header>
        <span aria-label={words}>
          {shown}
          <i className="caret" />
        </span>
      </div>
      <div className="switchrow">
        <img src="/first/kakite-icon.webp" alt="" />
        Kakite
        <span className="sw" aria-hidden />
      </div>
    </div>
  )
}
