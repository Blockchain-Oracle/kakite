// The line you type in, inside the black shape. It only comes for a reason: you pressed Type, you gave me a picture or marked some words, or somebody is in front of you. A page has its own place to sign or type.
import { Hand } from 'lucide-react'
import type { FocusEvent, Ref } from 'react'

const keepsFocus = (event: { preventDefault: () => void }) => event.preventDefault()

/** The hand in the black shape. `waves`: the camera is on and waits for your wave or your hands, and a green dot says so. */
export function HandHere({
  says,
  press,
  waves,
}: {
  says: string
  press: () => void
  waves?: 'waiting' | 'seen' | undefined
}) {
  return (
    <button
      type="button"
      className="hand"
      aria-label={says}
      title={says}
      data-waves={waves}
      onMouseDown={keepsFocus}
      onClick={press}
    >
      <Hand size={22} aria-hidden />
    </button>
  )
}

export function TypeHere({
  says,
  words,
  change,
  send,
  leave,
  field,
  hand,
}: {
  says: string
  words: string
  change: (words: string) => void
  send: (words: string) => void
  /** They went somewhere else without writing anything, or pressed Escape. */ leave: () => void
  field: Ref<HTMLInputElement>
  /** Only where nothing else on the page lets them sign. */ hand?: React.ReactNode
}) {
  const left = (event: FocusEvent<HTMLInputElement>) => {
    if (!words && !event.currentTarget.form?.contains(event.relatedTarget)) leave()
  }
  return (
    <form
      className="ask"
      onSubmit={(event) => {
        event.preventDefault()
        if (words.trim()) send(words.trim())
      }}
    >
      {hand}
      <input
        ref={field}
        aria-label={says}
        placeholder={says}
        value={words}
        autoComplete="off"
        enterKeyHint="send"
        onBlur={left}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
          // First your words go. Empty, it's for what lies here too: the answer, or the picture.
          if (words) event.preventDefault()
          leave()
        }}
        onChange={(typed) => change(typed.target.value)}
      />
    </form>
  )
}
