// Typing to somebody who's there. What you say often stands under it, ready to press.
import type { Talk } from '@kakite/core/talk/talk'
import { useState, type KeyboardEvent } from 'react'
import { usePhrases } from '../data/phrases.ts'
import { Go } from '../parts/which-window.tsx'
import { typeHere } from '../parts/focus.ts'

/** Somebody who doesn't know Return: the button at the foot says what's typed. */
export const TYPES_HERE = 'type-to-them'
/** More than these is a list to read, and somebody is waiting. */
const READY = 3
export function TypeToThem({
  talk,
  close,
  instead,
}: {
  talk: Talk
  close: () => void
  /** Not for them to hear: the name of somebody at the table. It stays open for the next one. */
  instead?: { says: string; takes: (what: string) => void } | undefined
}) {
  const [words, setWords] = useState(''),
    { all } = usePhrases(),
    asks = instead?.says ?? 'Type, and they hear it'
  const says = (what: string) => {
    const its = what.trim()
    if (its && instead) {
      instead.takes(its)
      return setWords('')
    }
    if (its) talk.tell(its)
    close()
  }
  const leaves = (press: KeyboardEvent) => {
    if (press.key !== 'Escape') return
    press.stopPropagation()
    close()
  }
  return (
    <form
      id={TYPES_HERE}
      className="yours-type"
      onSubmit={(sent) => {
        sent.preventDefault()
        says(words)
      }}
    >
      <input
        onKeyDown={leaves}
        aria-label={asks}
        placeholder={asks}
        autoComplete="off"
        enterKeyHint="send"
        value={words}
        ref={typeHere}
        onChange={(typed) => setWords(typed.target.value)}
      />
      {!instead && (
        <div>
          {all.slice(0, READY).map(({ id, words: its }) => (
            <button
              key={id}
              type="button"
              onKeyDown={leaves}
              onClick={() => {
                talk.phrase(its)
                close()
              }}
            >
              {its}
            </button>
          ))}
          <Go to={['in-person', 'phrases']}>Change these</Go>
        </div>
      )}
    </form>
  )
}
