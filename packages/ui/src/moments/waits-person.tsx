// One person who waits: what they wrote, and then the card with the answer. It's the same one until it has really gone, because only a card that stays there lets its five seconds run out.
import type { AnAnswer } from '@kakite/core/asking/an-answer'
import type { InviteSays, Thread } from '@kakite/core/inbox/thread'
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
import { useAttachedTo } from './attached-to.tsx'
import { CardOpen } from './card.tsx'
import { CardsOpen } from './card-pile.tsx'
import { JobIn } from './job.tsx'
import { Line, undoes } from './line.tsx'
import { useOffered } from './offered.tsx'
import { useSignedAnswers, type Signable } from './signed-answers.ts'
import { Letter, SIGN_IT } from './their-letter.tsx'
import { ThrownAway } from './thrown-away.tsx'

const /** As long as something is going out, nothing of it may go by itself: with it the five seconds would stop. */ STAYS_MS = 600_000
type Moves = {
  finish: () => void
  /** With only one there's none. */ next: (() => void) | undefined
  askAgain: (() => void) | undefined
  /** One of the offered answers. */ picks: (words: string, offered: AnAnswer[]) => void
  /** They want to know what they could say. */ offers?: boolean | undefined
  /** They're asked to come to something. */ says?: (is: InviteSays) => void
  /** At another time of theirs. Without a mailbox there's no way to ask for that. */ asksFor?: () => void
  /** Nobody waits for an answer to that any more. */ isOff?: boolean
}
type Its = {
  thread: Thread
  isFront: boolean
  answer: Answer | undefined
  put: (part: InFront) => () => void
  stop: () => void
  forget: () => void
  /** A yes of theirs began to count, or couldn't. */ began: () => void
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
          data-goes={isFront && its.answer?.isBusy ? '' : undefined}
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

function Its({ thread, answer, stop, forget, began, moves }: Omit<Its, 'isFront' | 'put' | 'isHeld' | 'wasRead'>) {
  const { cards = [] } = answer ?? {},
    [card] = cards,
    toCards = useToCards(),
    [last, setLast] = useState<MyCard>(),
    attached = useAttachedTo(thread),
    offered = useOffered(thread, {
      said: answer?.words,
      isBusy: answer !== undefined && !answer.why,
      pick: moves.picks,
      isAsked: moves.offers,
    }),
    also = [...attached.asks, ...offered.asks]
  if (card && card !== last) setLast(card)
  // Taken back with its arrow, so the invitation is open again and nothing was thrown away.
  if (!answer && last && thread.invites) setLast(undefined)
  const letter = attached.opened ?? (
    <Letter
      thread={thread}
      small={sinceIn(thread)}
      answer={answer}
      isBusy={Boolean(answer?.isBusy && !answer.isFresh)}
      stop={stop}
      isOff={moves.isOff}
      row={attached.row}
      offered={offered.row}
    >
      {!answer?.isFresh &&
        (moves.says ? <Comes {...moves} says={moves.says} also={also} /> : <Foot {...moves} also={also} />)}
    </Letter>
  )
  // Only for as long as it takes to read what they said.
  if (answer?.isFresh) return letter
  if (cards.length > 1) return <CardsOpen cards={cards} />
  if (card)
    return (
      <CardOpen card={card} from="home" thread={thread} starts={answer?.says && !answer.hasBegun ? began : undefined} />
    )
  if (last && isWaiting(last))
    return (
      <ThrownAway
        cards={[last]}
        back={() => void toCards({ do: 'undrop', id: last.id }).catch(() => {})}
        over={() => {
          setLast(undefined)
          forget()
        }}
      />
    )
  // It has a question, or something went wrong.
  if (answer?.its && !answer.isBusy && !answer.why) return <JobIn id={answer.its.id} done={forget} />
  return letter
}

/** `also`: what else can be said to the letter above it. */
type Also = { also: readonly Signable[] }
function Foot({ finish, next, askAgain, isOff, also }: Moves & Also) {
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
  useSignedAnswers([...(askAgain ? [{ says: ASK, does: askAgain }] : []), ...also], false)
  return (
    <div className="inbox-foot" data-away={ends ? '' : undefined}>
      {!askAgain && !isOff && <p>{SIGN_IT}</p>}
      {ends ? createPortal(buttons, ends) : buttons}
    </div>
  )
}
const ASK = 'Ask again'

/** Somebody asks them to come. A yes needs nothing more than that, so it stands there to press. */
function Comes({
  says,
  asksFor,
  next,
  also,
}: Pick<Moves, 'asksFor' | 'next'> & Also & { says: (is: InviteSays) => void }) {
  const { starts, ends } = useSlots(),
    answers = (
      <span className="waits-answers">
        <button type="button" className="main" onClick={() => says('yes')}>
          Yes
        </button>
        <button type="button" onClick={() => says('no')}>
          No
        </button>
        {asksFor && (
          <button type="button" onClick={asksFor}>
            Another time
          </button>
        )}
      </span>
    ),
    on = next && (
      <span className="waits-ends">
        <button type="button" onClick={next}>
          Next
        </button>
      </span>
    )
  useSignedAnswers(also, false)
  return (
    <div className="inbox-foot" data-away={starts ? '' : undefined}>
      {starts ? createPortal(answers, starts) : answers}
      {on && ends ? createPortal(on, ends) : on}
    </div>
  )
}
