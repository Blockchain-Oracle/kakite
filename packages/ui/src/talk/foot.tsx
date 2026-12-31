// What can be pressed during a talk. Everything on the left makes the voice say something. Everything on the right is about the talk.
import { baseOf, ENGLISH } from '@kakite/core/languages'
import { SAY } from '@kakite/core/talk/steer'
import type { Talk, TalkNow } from '@kakite/core/talk/talk'
import { Ellipsis, Keyboard } from 'lucide-react'
import type { ReactNode } from 'react'
import { lesson } from '../use/phrases.ts'
import { useWhere } from '../parts/which-window.tsx'
import { addressOf } from '@kakite/core/places'
import { Menu } from '../parts/menu.tsx'
import { NoHands, type NoHandsNow } from './no-hands.tsx'
import { TYPES_HERE } from './type-to-them.tsx'
import { useEngine } from '../use/provider.tsx'

type Does = {
  /** Open or close where you type. */ type: () => void
  pick: () => void
  /** They sign something to the camera. */ theySign: () => void
  /** They'd rather type. */ theyType: () => void
  /** Your words turn round to them, on a phone that lies between you. */ turnsRound?: (() => void) | undefined
  /** The line that says what isn't right is signed. */ signsLine?: (() => void) | undefined
  end: () => void
}
export function Foot({
  talk,
  now,
  isOpening,
  isNaming,
  isTyping,
  isSeveral,
  noHands,
  does,
}: {
  talk: Talk
  now: TalkNow
  /** Nobody has said anything yet. */ isOpening: boolean
  isNaming: boolean
  isTyping: boolean
  isSeveral: boolean
  /** Why they can't be seen signing. */ noHands: NoHandsNow | undefined
  does: Does
}) {
  const engine = useEngine()
  if (isNaming)
    return (
      <footer className="talk-below">
        <TypeButton isTyping={isTyping} type={does.type} says="Type a name" takes="Add it" />
        <span>
          <button type="button" className="main" onClick={() => engine.table.thatsEverybody(talk)}>
            That’s everybody
          </button>
        </span>
      </footer>
    )
  return (
    <footer className="talk-below">
      {/* Before the talk Say hello is the dark one, and two would both ask for you. */}
      <TypeButton
        isTyping={isTyping}
        isMain={Boolean(noHands) && !isOpening}
        type={does.type}
        says={
          <>
            <Keyboard size={20} aria-hidden />
            Type
          </>
        }
        takes="Say it"
      />
      {noHands && <NoHands it={noHands} isBefore={isOpening} />}
      {!isOpening && (
        <>
          <button type="button" onClick={() => talk.say(SAY.again)}>
            Again?
          </button>
          <button type="button" onClick={() => talk.say(SAY.slower)}>
            Slower?
          </button>
          {isSeveral && (
            <button type="button" onClick={talk.myTurn}>
              My turn
            </button>
          )}
        </>
      )}
      <span>
        {!isOpening && (
          <button
            type="button"
            aria-pressed={Boolean(now.missed)}
            onClick={() => (now.missed ? talk.knowsIt() : talk.missed())}
          >
            {now.missed ? 'Back to the table' : 'What did I miss?'}
          </button>
        )}
        <More talk={talk} now={now} isOpening={isOpening} does={does} />
        {!isOpening && (
          <button type="button" className="main" onClick={does.end}>
            End
          </button>
        )}
      </span>
    </footer>
  )
}

/** It opens where you type. While it's open, it's what Return does. Two buttons with a key each: one that turned into the other while it's pressed would send the empty field at once. */
const TypeButton = ({
  isTyping,
  isMain = false,
  type,
  says,
  takes,
}: {
  isTyping: boolean
  isMain?: boolean
  type: () => void
  says: ReactNode
  takes: string
}) =>
  isTyping ? (
    <button key="takes" type="submit" form={TYPES_HERE} className="main">
      {takes}
    </button>
  ) : (
    <button key="opens" type="button" className={isMain ? 'main' : undefined} onClick={type}>
      {says}
    </button>
  )

function More({
  talk,
  now: { behind, isForgetting, language, people, phase, shortens },
  isOpening,
  does,
}: {
  talk: Talk
  now: TalkNow
  isOpening: boolean
  does: Does
}) {
  const engine = useEngine()
  const { go } = useWhere()
  return (
    <Menu
      side="top"
      align="end"
      button={
        <button type="button">
          <Ellipsis size={20} aria-hidden />
          More
        </button>
      }
      items={[
        does.signsLine && { says: 'Sign that line to me', does: does.signsLine },
        behind && !shortens ? { says: 'Sign it shorter', does: talk.shorter } : undefined,
        {
          says: isForgetting ? 'Write it down again' : 'Write nothing down',
          does: () => talk.forget(!isForgetting),
        },
        {
          says: baseOf(language) === ENGLISH ? 'They speak another language' : 'They speak something else',
          does: does.pick,
        },
        isOpening ? undefined : { says: 'They want to sign something', does: does.theySign },
        isOpening ? undefined : { says: 'Show them a sign', does: () => lesson.set('') },
        { says: 'They’d rather type', does: does.theyType },
        does.turnsRound && { says: 'Lay it between us', does: does.turnsRound },
        !isOpening && people.length < 2
          ? { says: 'More people are here now', does: () => engine.table.asksForNames(talk) }
          : undefined,
        isOpening
          ? { says: 'Play a video, and I sign it', does: () => go(addressOf('in-person', 'plays')) }
          : undefined,
        phase === 'rests' ? undefined : { says: 'Stop listening', does: () => engine.room.stopsListening(talk) },
      ]}
    />
  )
}
