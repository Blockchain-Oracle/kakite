// You type instead of signing. To the people, and they hear it. To Kakite, and nobody hears it. Or the name of somebody at the table.
import { readyFor } from '@kakite/core/kept/phrase'
import type { Types } from '@kakite/core/talk/what-stands'
import { useEffect, useState } from 'react'
import { device } from '../engine/device.ts'
import { typeHere } from '../parts/focus.ts'
import { usePhrases } from '../use/phrases.ts'
import { useEngine } from '../use/provider.tsx'
import type { OnStage } from './on-stage.ts'

const SAYS: Record<Types, string> = {
  them: 'Type, and they hear it',
  kakite: 'Ask me. They hear nothing.',
  table: 'Their name',
}
/** So many of what they say often stand under it. */
const READY = 3

export function TypesHere({
  on: { talk, app },
  to,
  isLarge,
}: {
  on: OnStage
  to: Types
  /** On the talk's own page, and there "Type" itself stands under it, pressed. */ isLarge: boolean
}) {
  const engine = useEngine(),
    { all } = usePhrases(),
    [words, setWords] = useState(''),
    close = () => (to === 'kakite' ? engine.whoGets.notNow() : engine.stage.types(false))
  useTypesAtNotch()
  const takes = () => {
    const its = words.trim()
    if (!its) return
    setWords('')
    // Several sit at a table, so it stays open for the next name.
    if (to === 'table') return engine.table.typesName(talk, its)
    if (to === 'kakite') return void engine.whoGets.ask(its)
    engine.room.tells(its)
    close()
  }
  return (
    <form
      className="stage-types"
      onSubmit={(sent) => {
        sent.preventDefault()
        takes()
      }}
    >
      <input
        ref={typeHere}
        value={words}
        placeholder={SAYS[to]}
        aria-label={SAYS[to]}
        autoComplete="off"
        spellCheck={to !== 'table'}
        autoCapitalize={to === 'table' ? 'words' : 'sentences'}
        onChange={(typed) => setWords(typed.target.value)}
        onKeyDown={(press) => {
          if (press.key !== 'Escape') return
          press.stopPropagation()
          close()
        }}
      />
      <div>
        {to === 'them' &&
          readyFor(all, !app, READY).map((one) => (
            <button
              key={one}
              type="button"
              className="stage-ready"
              dir="auto"
              onClick={() => {
                engine.room.phrase(one)
                close()
              }}
            >
              {one}
            </button>
          ))}
        {!(isLarge && to === 'them') && (
          <button type="button" onClick={close}>
            {to === 'table' ? 'Done' : app ? 'Close' : 'Not now'}
          </button>
        )}
      </div>
    </form>
  )
}

/** The shape over the screen has no keyboard of its own. As long as somebody types in it, it does. */
export function useTypesAtNotch() {
  useEffect(() => {
    const { takesKeys } = device()
    takesKeys?.(true)
    return () => takesKeys?.(false)
  }, [])
}
