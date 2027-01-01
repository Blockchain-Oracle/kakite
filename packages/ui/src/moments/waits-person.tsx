// One person who waits: what they wrote, and then the card with the answer. It's the same one until it has really gone, because only a card that stays there lets its five seconds run out.
import type { Thread } from '@kakite/core/inbox/thread'
import { sinceIn } from '@kakite/core/inbox/says'
import { isWaiting } from '@kakite/core/cards/card'
import type { MyCard } from '@kakite/core/kept/kept'
import { useEffect, useEffectEvent, useState } from 'react'
import { Check } from 'lucide-react'
import { createPortal } from 'react-dom'
import { PartOf, type InFront } from '../frame/shape-context.ts'
import { NoteContext, type Said } from '../use/note.ts'
import { useSlots } from '../use/slots.ts'
import { useToCards } from '../use/things.ts'
import type { Answer } from './answers.ts'
import { CardOpen } from './card.tsx'
import { CardsOpen } from './card-pile.tsx'
import { DayBeside } from './day-beside.tsx'
import { JobIn } from './job.tsx'
import { Line, undoes } from './line.tsx'
import { useSignedAnswers } from './signed-answers.ts'
import { Letter, SIGN_IT } from './their-letter.tsx'
import { ThrownAway } from './thrown-away.tsx'

const /** As long as something is going out, nothing of it may go by itself: with it the five seconds would stop. */ STAYS_MS = 600_000
type Moves = {
  finish: () => void
  /** With only one there's none. */ next: (() => void) | undefined
  askAgain: (() => void) | undefined
}
type Its = {
  thread: Thread
  isFront: boolean
  answer: Answer | undefined
  put: (part: InFront) => () => void
  stop: () => void
  forget: () => void
  moves: Moves
  wasRead: () => void
  isHeld: boolean
}

export function Person({ isFront, put, isHeld, wasRead, ...its }: Its) {
  /** What a card says about itself stands under it. At the notch it would take the place of everybody who waits. */
  const [note, setNote] = useState<Said>()
  const seen = useEffectEvent(wasRead)
  useEffect(() => {
    if (isFront) seen()
  }, [isFront])
  return (
    <PartOf value={put}>
      <NoteContext value={setNote}>
        <div
          className="reply hangs waits-person"
          hidden={!isFront}
          data-goes={its.answer?.isBusy ? '' : undefined}
          data-reads-ms={isHeld ? STAYS_MS : undefined}
        >
          <Its {...its} />
          {note && (
            <Line
              key={note.words}
              isBeside
              says={note.words}
              acts={note.undo ? [undoes(note.undo)] : note.act ? [note.act] : []}
              gone={() => setNote(undefined)}
            />
          )}
        </div>
      </NoteContext>
    </PartOf>
  )
}

function Its({ thread, answer, stop, forget, moves }: Omit<Its, 'isFront' | 'put' | 'isHeld' | 'wasRead'>) {
  const { cards = [] } = answer ?? {},
    [card] = cards,
    toCards = useToCards(),
    [last, setLast] = useState<MyCard>()
  if (card && card !== last) setLast(card)
  if (cards.length > 1) return <CardsOpen cards={cards} />
  if (card) return <CardOpen card={card} from="home" beside={<DayBeside thread={thread} />} />
  if (last && isWaiting(last))
    return (
      <ThrownAway
        card={last}
        back={() => void toCards({ do: 'undrop', id: last.id }).catch(() => {})}
        over={() => {
          setLast(undefined)
          forget()
        }}
      />
    )
  // It has a question, or something went wrong.
  if (answer?.its && !answer.isBusy && !answer.why) return <JobIn id={answer.its.id} done={forget} />
  return (
    <Letter thread={thread} small={sinceIn(thread)} answer={answer} isBusy={Boolean(answer?.isBusy)} stop={stop}>
      <Foot {...moves} />
    </Letter>
  )
}

function Foot({ finish, next, askAgain }: Moves) {
  const { ends } = useSlots(),
    buttons = (
      <span className="waits-ends">
        {askAgain && (
          <button type="button" className="main" onClick={askAgain}>
            {ASK}
          </button>
        )}
        <button type="button" onClick={finish}>
          <Check size={18} strokeWidth={2.4} aria-hidden />
          Done
        </button>
        {next && (
          <button type="button" onClick={next}>
            Next
          </button>
        )}
      </span>
    )
  // The other two can be said to the whole pile, also with a card in front.
  useSignedAnswers(askAgain ? [{ says: ASK, does: askAgain }] : [], false)
  return (
    <div className="inbox-foot" data-away={ends ? '' : undefined}>
      {!askAgain && <p>{SIGN_IT}</p>}
      {ends ? createPortal(buttons, ends) : buttons}
    </div>
  )
}
const ASK = 'Ask again'
