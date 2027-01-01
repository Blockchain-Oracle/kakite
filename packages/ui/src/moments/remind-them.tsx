// "Remind Sam?" One row, asked once. "Yes" puts the same question on a card that waits for Send, and nothing goes before that.
import { calledOn, whereTo } from '@kakite/core/cards/says'
import { isShortEnough, saysHowLong, type Awaits } from '@kakite/core/inbox/awaits'
import type { MyCard } from '@kakite/core/kept/kept'
import { calledInside, firstName, isKin } from '@kakite/core/memory/who'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { begin } from '../engine/jobs.ts'
import { useHint, useShape } from '../frame/shape-context.ts'
import { PersonMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { useNobodyAnswered } from '../use/nobody-answered.ts'
import { usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { AsksThem } from './asks-them.tsx'
import { useBegins } from './begins.ts'
import { useSignedAnswers } from './signed-answers.ts'

/** Afterwards nobody asks again. "Who never answered me?" still finds it. */
const ASKED_MS = 20_000

/** It has no place of its own: it comes where Kakite answers, once nothing else stands there. */
export function NobodyAnswered({ isBusy, close }: { isBusy: boolean; close: () => void }) {
  const { say } = useShape()
  useNobodyAnswered(isBusy, (card) => say(<RemindThem card={card} close={close} />))
  return null
}

export function RemindThem({ card, close }: { card: MyCard; close: () => void }) {
  const engine = useEngine(),
    { now, start, leave } = useBegins(undefined),
    // Our server takes it off the card as soon as they were asked.
    [awaits] = useState(card.awaits),
    [isYes, setIsYes] = useState(false),
    called = calledOn(card.to[0]!),
    name = isKin(called) ? called : firstName(called),
    isSame = isShortEnough(card.words),
    words = isSame ? card.words : `Ask ${calledInside(name)} again.`
  const asks = ({ at, thread }: Awaits) => {
    setIsYes(true)
    void start(() => begin(engine, words, { letter: { at, thread, again: isSame ? 'same' : true } }))
  }
  if (isYes && awaits)
    return (
      <AsksThem
        writes={{ words, about: whereTo(card) }}
        name={called}
        logo={card.logo}
        now={now}
        again={() => asks(awaits)}
        stop={() => {
          leave()
          setIsYes(false)
        }}
        done={close}
      />
    )
  return <Question name={name} card={card} yes={() => awaits && asks(awaits)} close={close} />
}

function Question({ name, card, yes, close }: { name: string; card: MyCard; yes: () => void; close: () => void }) {
  const [now] = useState(() => Date.now())
  usePasses(ASKED_MS, close)
  useHint('Sign “yes” or “no”')
  useSignedAnswers(
    [
      { says: 'Yes', does: yes },
      { says: 'No', does: close },
    ],
    true,
  )
  return (
    <section className="asks-once" role="status">
      <PersonMark name={name} logo={card.logo} />
      <span>
        <b dir="auto">{`Remind ${calledInside(name)}?`}</b>
        <small>{saysHowLong(card.stoodAt, now)}</small>
      </span>
      <Button onClick={yes}>Yes</Button>
      <Button look="round" aria-label="No" title="No" onClick={close}>
        <Trash2 size={21} aria-hidden />
      </Button>
    </section>
  )
}
