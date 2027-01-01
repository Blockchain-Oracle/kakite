// Words on a paper. Press them, and you type right where they stand: nothing about how they look changes.
import type { ReactNode } from 'react'
import { typeHere } from './focus.ts'

/** From here on they're set a little smaller. */
export const LONG_LETTER = 100

export function LetterWords({
  words,
  typed,
  type,
  keep,
  enters,
  language,
  isFixed = false,
  isBusy = false,
  children = words,
}: {
  words: string
  /** What they've typed so far. Without it nobody is typing. */ typed: string | undefined
  /** Nothing: they've stopped, and it stays as it was. */ type: (words: string | undefined) => void
  /** They're done, and it's theirs now. */ keep: () => void
  /** ⌘ and Enter, while they type. */ enters?: () => void
  language?: string | undefined
  /** They can't be changed here. */ isFixed?: boolean
  isBusy?: boolean
  /** The same words, when something in them is marked. */ children?: ReactNode
}) {
  const how = {
    className: 'exact',
    dir: 'auto',
    lang: language,
    'data-long': words.length > LONG_LETTER || undefined,
  } as const
  if (typed !== undefined)
    return (
      <textarea
        {...how}
        aria-label="Change it"
        value={typed}
        ref={typeHere}
        onChange={(now) => type(now.target.value)}
        onBlur={keep}
        onKeyDown={(press) => {
          if (press.key === 'Escape') {
            press.preventDefault()
            press.stopPropagation()
            type(undefined)
          }
          if (press.key === 'Enter' && (press.metaKey || press.ctrlKey)) (enters ?? keep)()
        }}
      />
    )
  return isFixed ? (
    <p {...how}>{children}</p>
  ) : (
    <button {...how} type="button" title="Change it" disabled={isBusy} onClick={() => type(words)}>
      <span className="sr">Change it. </span>
      {children}
    </button>
  )
}
