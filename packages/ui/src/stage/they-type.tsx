// For somebody who'd rather not talk, or when it's too loud. They sit beside you and type on this computer, and it's signed to you like anything they say.
import { useState } from 'react'
import { typeHere } from '../parts/focus.ts'
import { useEngine } from '../use/provider.tsx'
import { Before } from './mine.tsx'
import type { OnStage } from './on-stage.ts'
import { useTypesAtNotch } from './types.tsx'

const SAYS = 'Type here, and it’s signed.'
/** It stays open, because whoever types one sentence types the next one too. */
export function TheyType({ on }: { on: OnStage }) {
  const engine = useEngine(),
    [words, setWords] = useState(''),
    close = () => engine.stage.theyType(false)
  useTypesAtNotch()
  return (
    <>
      <Before on={on} />
      <form
        className="stage-types stage-they-type"
        onSubmit={(sent) => {
          sent.preventDefault()
          on.talk.typed(words)
          setWords('')
        }}
      >
        <input
          ref={typeHere}
          aria-label={SAYS}
          placeholder={SAYS}
          value={words}
          autoComplete="off"
          enterKeyHint="send"
          onChange={(typed) => setWords(typed.target.value)}
          onKeyDown={(press) => {
            if (press.key !== 'Escape') return
            press.stopPropagation()
            close()
          }}
        />
        <div>
          <button type="submit" data-main="">
            Show me
          </button>
          <button type="button" onClick={close}>
            They talk again
          </button>
        </div>
      </form>
    </>
  )
}
