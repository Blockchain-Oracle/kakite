// For somebody who'd rather not talk, or when it's too loud. They type on this computer, and it's signed like anything they say.
import type { Talk } from '@kakite/core/talk/talk'
import { X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../parts/button.tsx'

export function TheyType({ talk, close }: { talk: Talk; close: () => void }) {
  const [words, setWords] = useState('')
  return (
    <form
      className="they-type"
      onSubmit={(sent) => {
        sent.preventDefault()
        talk.typed(words)
        setWords('')
      }}
    >
      <input
        aria-label="They type here"
        placeholder="Type here, and I’ll see it signed"
        value={words}
        autoComplete="off"
        enterKeyHint="send"
        onChange={(typed) => setWords(typed.target.value)}
      />
      <Button type="submit" disabled={!words.trim()}>
        Show them
      </Button>
      <button type="button" className="they-type-shut" aria-label="They talk again" onClick={close}>
        <X size={20} aria-hidden />
      </button>
    </form>
  )
}
