// “What should I say?”, about something they selected or showed: what whoever wrote it wants, and up to three answers by their names. The one they pick becomes a letter of theirs.
import { WHAT_TO_SAY, type Answers } from '@kakite/core/asking/answers'
import { languageName } from '@kakite/core/languages'
import { useHint } from '../frame/shape-context.ts'
import { Button } from '../parts/button.tsx'
import { Names } from '../parts/names.tsx'
import { ANSWERS } from './card.tsx'
import { GAVE_ORDERS } from './offered.tsx'

/** There's something in front of them that could be a message. */
export const WhatToSay = ({ press }: { press: () => void }) => (
  <div className="what-to-say">
    <Button look="plain" onClick={press}>
      {WHAT_TO_SAY}
    </Button>
  </div>
)
const WHICH_ONE = 'Which one? Or sign your own'
export function PickAnswer({ got, pick }: { got: Answers; pick: (at: number) => void }) {
  useHint(WHICH_ONE)
  const { from, wants, offered, isGroup, tried } = got,
    language = offered[0]?.language
  return (
    <section className="pick-answer">
      {from && <small>From {from}</small>}
      <p dir="auto">{wants}</p>
      <Names label={ANSWERS} of={offered.map(({ says }) => says)} pick={pick} hasKeys />
      {isGroup && <small>Everybody there will read it.</small>}
      {language && <small>It goes out in {languageName(language)}.</small>}
      {tried && <small>{GAVE_ORDERS}</small>}
    </section>
  )
}
