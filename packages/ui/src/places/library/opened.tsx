// A note or a letter of theirs, opened again. It's the same letter as right after signing it, with what it once was under it.
import { asChange, type Of } from '@kakite/core/kept/kept'
import { ENGLISH, languageName } from '@kakite/core/languages'
import { nextOf } from '@kakite/core/kept/thing'
import { dayOf, timeOf } from '@kakite/core/when'
import { useEffect } from 'react'
import { theLast } from '../../data/last.ts'
import { howItWent, letterGoes } from '../../data/letter-goes.ts'
import { Letter } from '../../moments/letter.tsx'
import { Button } from '../../parts/button.tsx'
import { useWhere } from '../../parts/which-window.tsx'
import { notYet, useNote } from '../../use/note.ts'
import { useEngine } from '../../use/provider.tsx'
import { useSave } from '../../use/things.ts'
import { Back, type From } from '../back.tsx'
import { whatIsWrong } from './line.tsx'

export function Opened({ thing, from }: { thing: Of<'note'>; from: From }) {
  const { go } = useWhere(),
    engine = useEngine(),
    save = useSave(),
    tell = useNote()
  const { id, words, body, madeAt } = thing,
    { to, went, signed, language, english } = body,
    at = `${dayOf(madeAt)} at ${timeOf(madeAt)}`
  // "Shorter" is about this one now, also when it's from last week.
  useEffect(() => {
    if (!went) theLast.is(id)
  }, [went, id])
  /** One press brings the last ones back. */
  const backToSigned = () => {
    const was = asChange(thing),
      now = nextOf(was, { words: signed!, body: to === undefined ? {} : { to } }),
      keeps = (change: typeof now) => void save(change).catch((error) => tell(notYet(error)))
    keeps(now)
    tell({ words: 'Back to your own words', undo: () => keeps(nextOf(now, { words, body })) })
  }
  return (
    <>
      {from === 'library' && <Back to={from} />}
      <div className="one">
        <p className="when">
          {whatIsWrong(thing) ?? (went ? howItWent(went) : to === undefined ? `A note, ${at}` : `Not sent yet. ${at}`)}
        </p>
        <Letter
          isPage
          made={{ note: asChange(thing) }}
          first={signed ?? words}
          goes={async (letter, whom) => go(`/home/${await letterGoes({ engine, save }, letter, whom)}`)}
          done={() => go(`/${from}`)}
        >
          {english !== undefined && (
            <div className="first-said">
              <h2 className="part">In English, before I wrote it in {languageName(language ?? ENGLISH)}</h2>
              <p>{english}</p>
            </div>
          )}
          {signed && signed !== english && (
            <div className="first-said">
              <h2 className="part">Your own words</h2>
              <p>{signed}</p>
              {!went && (
                <Button look="plain" onClick={backToSigned}>
                  Go back to this
                </Button>
              )}
            </div>
          )}
        </Letter>
      </div>
    </>
  )
}
