// "What should I say?" on a page: a few answers to what they selected or showed. Picked, one is a letter of theirs, with the others still above it.
import { whichAnswer } from '@kakite/core/cards/which-answer'
import { asksForAnswers, WHAT_TO_SAY, whichOffered, type Answers, type ToAnswer } from '@kakite/core/asking/answers'
import { saidToCard } from '@kakite/core/cards/card'
import { asFault, Fault, FAULTS } from '@kakite/core/faults'
import type { Change } from '@kakite/core/kept/thing'
import type { ReactNode, RefObject } from 'react'
import { asLetter, othersOf, thinkOf } from '../data/answering.ts'
import { theDraft, type Made } from '../data/making.ts'
import { Line } from '../moments/line.tsx'
import { GAVE_ORDERS, WAITS_FOR_NONE } from '../moments/offered.tsx'
import { PickAnswer } from '../moments/pick-answer.tsx'
import { Own } from '../moments/sign-it.tsx'
import { YourWords } from '../moments/words.tsx'
import { Reply } from '../parts/reply.tsx'
import { usePaperRef } from '../use/paper-ref.ts'
import { useEngine } from '../use/provider.tsx'
import type { Selecting } from './about.tsx'
import { useEnter } from './enter.tsx'
import { Give, inShort } from './seen.tsx'
import type { InFront } from './shape-context.ts'
import type { Showing } from './showing.tsx'

type Speaks = () => { isWanted: () => boolean; isLast: () => boolean; show: (answer: ReactNode) => void }

export function useOffers({
  path,
  front,
  showing,
  about,
  speaks,
  say,
  isHere,
  keepsNote,
  opens,
  setIsWriting,
}: {
  path: string
  front: RefObject<InFront | undefined>
  showing: Showing
  about: Selecting
  /** From here on this one speaks, and nobody before it. */ speaks: Speaks
  say: (answer: ReactNode) => void
  isHere: () => boolean
  keepsNote: (note: Change) => void
  /** The letter that one of them becomes. */ opens: (made: Made) => ReactNode
  setIsWriting: (is: boolean) => void
}) {
  const engine = useEngine(),
    enter = useEnter(),
    /** What they're picking from. It stays while they sign "the second one". `was`: the letter that has one of them now. */
    offersRef = usePaperRef<{ got: Answers; at: string; was?: Change }>(path)
  const done = () => say(null)
  const isOpen = () => (offersRef.current?.at === path ? offersRef.current : undefined)
  const pick = (at: number) => {
    const from = isOpen(),
      one = from?.got.offered[at]
    if (!from || !one || from.was?.words === one.words) return
    speaks()
    const made = asLetter(one, from.got, from.was)
    offersRef.current = { ...from, was: made.note }
    // From here on, "shorter" is about the letter.
    about.drop()
    keepsNote(made.note)
    say(opens(made))
  }
  /** What else this letter could have said, to put above it. */
  const namesFor = (note: Change): LettersNames | undefined => {
    const got = othersOf(note)
    return (
      got && {
        of: got.offered.map(({ says }) => says),
        now: whichAnswer(note.words, got.offered),
        pick(at) {
          offersRef.current = { got, at: path, was: note }
          pick(at)
        },
      }
    )
  }
  /** It reads the message in front of them, and thinks of what they could answer. */
  const offer = async (words = WHAT_TO_SAY) => {
    const { isWanted, isLast, show } = speaks(),
      there = showing.forQuestion(),
      selected = there ? undefined : about.now,
      asked: ToAnswer | undefined = there ? { sees: there.sees } : selected && { selected: selected.words }
    offersRef.current = undefined
    showing.stopWaiting()
    if (!asked) {
      show(
        <Reply
          small={words}
          done={() => {
            showing.stopWaiting()
            done()
          }}
          more={
            <div className="gap">
              <Give />
            </div>
          }
        >
          <Own>Show me the message, and I’ll think of a few.</Own>
        </Reply>,
      )
      showing.waitFor(() => void offer())
      return
    }
    setIsWriting(true)
    showing.setIsLooking(Boolean(asked.sees))
    show(<YourWords words={words} isRead />)
    const thought = await thinkOf(engine, asked).catch(asFault)
    if (!isLast()) return
    setIsWriting(false)
    showing.setIsLooking(false)
    if (!isWanted()) return
    if (thought instanceof Fault) {
      const { code } = thought
      show(
        <Line
          says={inShort(code)}
          again={FAULTS[code].again || code === 'not-written' ? () => void offer(words) : undefined}
          stays="long"
          gone={done}
        />,
      )
      if (code === 'sign-in-first') enter()
      return
    }
    const { got } = thought
    if (!got.offered.length)
      return show(<Line says={got.tried ? GAVE_ORDERS : WAITS_FOR_NONE} stays="long" gone={done} />)
    offersRef.current = { got, at: path }
    show(<PickAnswer got={got} pick={pick} />)
  }
  /** Says whether it was about those. Everything else is their own answer, and then these have done their job. */
  const toOffers = (words: string) => {
    const now = isOpen()
    if (!now) return false
    const at = whichOffered(words, now.got.offered)
    if (at !== undefined) pick(at)
    // Which one isn't said yet, so nothing can go.
    else if (now.was || saidToCard(words) !== 'send') {
      offersRef.current = undefined
      return false
    }
    return true
  }
  /** "What should I say?", in any of the usual ways. With a letter from before in front of them, the others stand above it already. */
  const asksAgain = async (words: string) => {
    if (!asksForAnswers(words)) return false
    const id = front.current?.letter,
      letter = id ? theDraft(await engine.things.now().catch(() => []), id) : undefined
    if (isHere() && !(letter && othersOf(letter))) void offer(words)
    return true
  }
  return { offer, namesFor, toOffers, asksAgain, stop: () => (offersRef.current = undefined) }
}
export type LettersNames = { of: string[]; now: number; pick: (at: number) => void }
