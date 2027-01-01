// The line to type in. It hangs from the top of the screen, and only then does the shape take the keyboard.
import { typeHere } from '@kakite/ui/focus'
import { useState } from 'react'

const ASKS = 'What do you need?'
/** Only for when it can't see them. What's typed here is something to do, never something to write. */
export function Type({
  says = ASKS,
  begins,
  take,
}: {
  /** In a call it's to them, and they hear it. */
  says?: string
  begins?: () => void
  take: (words: string) => void
}) {
  const [words, setWords] = useState('')
  return (
    <form
      className="to-type"
      onSubmit={(sent) => {
        sent.preventDefault()
        if (words.trim()) take(words.trim())
      }}
    >
      <input
        aria-label={says}
        placeholder={says}
        autoComplete="off"
        value={words}
        ref={typeHere}
        onChange={(typed) => {
          begins?.()
          setWords(typed.target.value)
        }}
      />
    </form>
  )
}
