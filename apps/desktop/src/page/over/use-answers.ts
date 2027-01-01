// "What should I say?": a few answers to pick from, into the box, and then the card that sends it. By itself only where they said so.
// What happens over the screen: the key, your words, and where they end up.
import { WHAT_TO_SAY, whichOffered, type Answers, type Offered, type ToAnswer } from '@kakite/core/asking/answers'
import { gapsIn, saidToCard, saidToGap } from '@kakite/core/cards/card'
import { Fault as AFault, asFault, FAULTS } from '@kakite/core/faults'
import { saysYes } from '@kakite/core/kept/job'
import { asChange, type Of } from '@kakite/core/kept/kept'
import { type Unseen } from '@kakite/core/asking/seeing'
import { shortly, type Body } from '@kakite/core/kept/thing'
import { answersTo, asLetter, lookUp, othersOf } from '@kakite/ui/data/answering'
import { theLast } from '@kakite/ui/data/last'
import { makeAgain, withWords, type Made } from '@kakite/ui/data/making'
import { toldOnce } from '@kakite/ui/data/told'
import { begin } from '@kakite/ui/engine/jobs'
import { namesOf, ToPick } from '@kakite/ui/frame/answers'
import { useFront } from '@kakite/ui/frame/front'
import { saysOpen } from '@kakite/ui/moments/gaps'
import { audienceNow } from '@kakite/ui/look/audience'
import { Reply } from '@kakite/ui/parts/reply'
import { useEngine } from '@kakite/ui/use/provider'
import { useSave } from '@kakite/ui/use/things'
import { createElement, useEffect, useEffectEvent, useRef, type ReactNode } from 'react'
import type { LooksHow, Selected } from '../../contract.ts'
import { mac } from '../bridge.ts'
import type { Act } from '@kakite/ui/moments/line'
import type { Line } from './shown.ts'
import { ToFill } from './to-fill.tsx'
import { inEnglish } from '@kakite/ui/data/written-says'
import { CLOSED, IN_SHORT, NONE, toOf, withUnder } from './under.ts'
import { useBox } from './use-box.ts'
import type { Putting } from './use-put.ts'
import type { Seeing } from './use-screen.ts'
import type { Shape } from './use-shape.ts'

/** Asked so often, and then only You, "What I see", still knows about it. */
const ASKED_TIMES = [1, 2, 3]
export const OFFERS = 'offers-'
const WHICH = 'Which one? Or sign your own'
const lookAt = (how: LooksHow, target?: string) =>
  mac.ask('look', how, target).catch((): Unseen => ({ unseen: 'nothing' }))

export function useAnswers({
  shape,
  putting,
  screen,
  quiet,
  toFront,
  setBegun,
  things,
}: {
  shape: Shape
  putting: Putting
  screen: Seeing
  quiet: boolean
  toFront: ReturnType<typeof useFront>
  setBegun: (change: (all: string[]) => string[]) => void
  things: Of<'note'>[]
}) {
  const {
    now,
    setNow,
    roundRef,
    appRef,
    glassRef,
    about,
    doneWith,
    show,
    next,
    line,
    meanwhile,
    hang,
    hungRef,
    aside,
    signIn,
  } = shape
  const { lastInRef, put } = putting
  const { notSeen } = screen
  const engine = useEngine(),
    sendsBox = useBox(shape)
  const save = useSave()
  /** What hangs there to pick from, or the one they picked with something still open in it. It counts for as long as it hangs there. */
  const offeredRef = useRef<{
    target?: string | undefined
    what: ReactNode
    got: Answers
    asked?: ToAnswer | undefined
    was?: Made['note'] | undefined
    fills?: { made: Made; its: string; gap: string }
  }>(undefined)
  /** I asked if I may look by myself. */
  const mayAskRef = useRef<Line>(undefined)
  /** Their hands came up in this round, so they're saying something of their own. And it looks by itself right now. */
  const handsInRef = useRef(0),
    looksItselfRef = useRef(false)
  /** The same window once more: nobody has to think twice. */
  const beforeRef = useRef<{ saw: string; got: Answers }>(undefined)
  /** The line round the window goes, and what was drawn there before stays. */
  const stopsLooking = () => {
    looksItselfRef.current = false
    void mac.ask('draw', [], 'card', glassRef.current?.is === 'drawing')
  }

  const hangOffers = (got: Answers, asked?: ToAnswer, was?: Made['note'], isByItself = false, target?: string) => {
    const what = createElement(ToPick, {
      got,
      pick: (one: Offered) => pick(one, got, was, target),
      to: (to: string) => void offer({ asked: { ...asked, to }, target }),
      isAgain: Boolean(was),
      isByItself,
      done: next,
      ...(asked && !asked.found && { lookUp: () => void look(asked, target) }),
    })
    offeredRef.current = got.is === 'nothing' ? undefined : { what, got, asked, was, target }
    return what
  }
  /** What's open in them may stand in their apps. Then they're thought of once more. */
  const look = async (asked: ToAnswer, target?: string) => {
    const mine = show({ is: 'writing', words: 'Look in my apps' })
    try {
      const { id, found: comes } = await lookUp(engine, asked)
      setBegun((all) => [...all, id])
      toFront.putJob(id)
      if (mine !== roundRef.current) return
      toFront.showJob(id)
      const isStill = roundRef.current,
        found = await comes
      if (found && isStill === roundRef.current) {
        toFront.putJob()
        void offer({ asked: { ...asked, found }, target })
      }
    } catch (error) {
      if (mine === roundRef.current)
        line(IN_SHORT[asFault(error).code] ?? 'That didn’t work.', {
          again: () => void look(asked, target),
          stays: 'long',
        })
    }
  }
  const showOthers = (note: Made['note'], target?: string) => {
    const got = othersOf(note)
    if (got) hang(hangOffers(got, undefined, note, false, target), WHICH)
  }
  function pick(one: Offered, got: Answers, was?: Made['note'], target?: string) {
    const made = asLetter(one, got, was)
    doneWith()
    void save(made.note).catch(() => {})
    land(made, target)
  }
  /** Into the box where they were, or in the place of the one before. With something open in it, they're asked for that first. */
  function land(made: Made, target?: string) {
    const { note, written, old } = made,
      its = written?.english ?? note.words,
      [gap, ...more] = gapsIn({ words: its }),
      got = othersOf(note)
    if (gap) {
      const what = createElement(ToFill, {
        to: toOf(note),
        words: its,
        gaps: [gap, ...more],
        put: (words: string) => void fill(made, its, words, target),
        others: got && (() => showOthers(note, target)),
        done: next,
      })
      offeredRef.current = { what, target, got: got ?? NONE, fills: { made, its, gap } }
      return hang(what)
    }
    offeredRef.current = undefined
    const isIn = old !== undefined && lastInRef.current?.words === old
    void put(note.words, {
      target,
      goes: isIn ? 'ours' : 'there',
      ...(isIn && { old }),
      of: made,
      after: () => askToSend(made),
    })
  }
  /** In another language the sentence round it may have to change too, so it's written there anew. */
  async function fill(made: Made, its: string, words: string, target?: string) {
    const { note, old, written } = made,
      { language } = note.body as Body<'note'>
    if (!language) {
      const filled = withWords(note, words, its)
      void save(filled).catch(() => {})
      return land({ note: filled, old, ...(written && { written: { ...written, words } }) }, target)
    }
    const mine = show({ is: 'writing', words }),
      anew = await makeAgain({ engine, save, note, from: words, signed: its, how: { tidy: 'little', language } })
    if (mine !== roundRef.current) return
    if (anew.why)
      return line(IN_SHORT[anew.why] ?? 'That didn’t work.', {
        again: () => void fill(made, its, words, target),
        stays: 'long',
      })
    land({ ...anew, old }, target)
  }

  /** It's in the box. The last press is theirs, and "yes" to the card that comes is what presses it. */
  const askToSend = ({ note, written }: Made, says = '') => {
    const to = toOf(note),
      all = [says, written && inEnglish(written), `Send it${to ? ` to ${shortly(to)}` : ''}?`].filter(Boolean).join(' ')
    meanwhile(all, {
      acts: [
        {
          says: 'Press Send',
          does: () =>
            void sendsBox('Send it.', { ours: note.words }).then((isDone) => {
              if (!isDone) void ask('Send it.', { typed: note.words, to })
            }),
          isMain: true,
        },
        ...theOthers(note),
      ],
      stays: 'long',
    })
  }
  /** They were in no box. Whatever that app calls it, the place for their words can be opened for them, and the card is the yes. `isReply`: they or Kakite had looked at a message there. */
  const openPlace = (words: string, note: Made['note'] | undefined, isReply: boolean) => {
    const there = `in ${appRef.current || 'the window'} in front of me`
    return ask(
      isReply
        ? `Open the reply to this message ${there}, and write my answer there.`
        : `Open the place for these words ${there}, such as a new message, a comment or a note, and write them there.`,
      { picked: words, ...(note && { to: toOf(note) }) },
    )
  }
  const theOthers = (note: Made['note']): Act[] =>
    othersOf(note) ? [{ says: 'The other answers', does: () => showOthers(note) }] : []
  /** Something for a job of its own, that they pressed. `typed` lies in the box already, and `picked` doesn't. Neither they nor who it's to stand in `words`: a name can say anything. */
  const ask = async (words: string, its: { typed?: string; picked?: string; to?: string | undefined } = {}) => {
    const mine = show({ is: 'writing', words })
    try {
      const id = await begin(engine, words, its)
      setBegun((all) => [...all, id])
      toFront.putJob(id)
      if (mine === roundRef.current) toFront.showJob(id)
    } catch (error) {
      const { code } = asFault(error)
      if (mine !== roundRef.current) return
      if (code === 'sign-in-first' || code === 'who-is-this') signIn('Sign in to keep going.')()
      else
        line(IN_SHORT[code] ?? 'That didn’t work.', {
          again: () => void ask(words, its),
          stays: 'long',
        })
    }
  }

  /** They asked for it: "what should I say?" */
  const offer = async ({
    asked: from,
    words = WHAT_TO_SAY,
    typed = false,
    sees,
    target,
    selection = target ? undefined : about,
  }: {
    target?: string | undefined
    selection?: Selected | undefined
    asked?: ToAnswer
    words?: string
    typed?: boolean
    sees?: 'yes' | 'pick' | undefined
  } = {}) => {
    const mine = show({ is: 'writing', words })
    let asked = from ?? (selection && { selected: selection.words })
    if (!asked) {
      const first = await lookAt(sees ?? 'words', target),
        seen =
          'unseen' in first && first.unseen === 'picture' && mine === roundRef.current
            ? await lookAt('picture', target)
            : first
      if (mine !== roundRef.current) return
      if ('unseen' in seen) return notSeen(seen, words, typed, target)
      setNow({ is: 'writing', words, looksAt: appRef.current })
      asked = { sees: seen, app: appRef.current }
    }
    const got = await answersTo(engine, asked).catch(asFault)
    if (mine !== roundRef.current) return
    stopsLooking()
    if (!(got instanceof AFault))
      return hang(hangOffers(got, asked, undefined, false, target), got.is === 'nothing' ? undefined : WHICH)
    if (got.code === 'sign-in-first' || got.code === 'who-is-this') return signIn('Sign in to keep going.')()
    line(IN_SHORT[got.code] ?? 'That didn’t work.', {
      again:
        FAULTS[got.code].again || got.code === 'not-written' ? () => void offer({ asked, words, target }) : undefined,
      stays: 'long',
    })
  }

  const removeOffer = useEffectEvent(() => {
    if (looksItselfRef.current) stopsLooking()
    mayAskRef.current = beforeRef.current = undefined
  })
  useEffect(() => {
    if (quiet) removeOffer()
  }, [quiet])
  /** Nobody asked for it. So whatever goes wrong, and when nothing waits for them there, it says nothing. */
  const byItself = async () => {
    const audience = audienceNow()
    if (audience.quiet) return
    const mine = roundRef.current,
      isStill = () => audience === audienceNow() && mine === roundRef.current && handsInRef.current !== mine
    // Said now, and not when the page is drawn: it only looks for somebody who's here.
    const [{ when, offers }, isAllowed] = await Promise.all([mac.ask('sees'), mac.ask('types')])
    if (when !== 'always' || !isAllowed || offers === false || !isStill()) return
    if (offers === undefined) {
      if (!engine.camera.now().yes || !ASKED_TIMES.some((time) => toldOnce(`${OFFERS}${time}`))) return
      mayAskRef.current = {
        is: 'line',
        says: 'Shall I offer answers when there’s a message in front of you?',
        acts: [
          { says: 'Yes', does: () => mayOffer(true) },
          { says: 'No', does: () => mayOffer(false) },
        ],
        next,
        stays: 'long',
      }
      mayAskRef.current.automatic = true
      return setNow(withUnder(mayAskRef.current))
    }
    looksItselfRef.current = true
    const seen = await mac.ask('look', 'itself').catch(() => CLOSED)
    if ('unseen' in seen || !('pieces' in seen) || !isStill()) {
      looksItselfRef.current = false
      return
    }
    const saw = JSON.stringify([appRef.current, seen.title, seen.pieces.map(({ words, now: its }) => [words, its])]),
      isHere = engine.me.whileHere(),
      got =
        beforeRef.current?.saw === saw
          ? beforeRef.current.got
          : await answersTo(engine, { sees: seen, app: appRef.current, byItself: true }).catch(() => undefined)
    // Whoever is here by now may be somebody else.
    if (!isHere() || audience !== audienceNow()) return
    if (got) beforeRef.current = { saw, got }
    if (mine === roundRef.current && looksItselfRef.current) stopsLooking()
    if (got && got.is !== 'nothing' && isStill()) {
      setNow(
        withUnder({
          is: 'says',
          automatic: true,
          what: hangOffers(got, { sees: seen, app: appRef.current }, undefined, true),
          asks: WHICH,
        }),
      )
    }
  }
  const mayOffer = (offers: boolean) => {
    mayAskRef.current = undefined
    void mac.ask('setSees', { offers }).then(() => {
      if (offers) void byItself()
    })
    if (offers) next()
    else meanwhile('Okay. Sign “what should I say?” when you want some.')
  }

  /** Says whether it was about those. Everything else is an answer of their own. */
  const toOffers = (words: string, pinned?: string) => {
    if ((now.is === 'signing' || now.is === 'typing') && now.under && now.under === mayAskRef.current) {
      const isYes = saysYes(words)
      if (isYes || /^no\b/i.test(words.trim())) {
        mayOffer(isYes)
        return true
      }
    }
    const its =
        offeredRef.current && hungRef.current?.what === offeredRef.current.what ? offeredRef.current : undefined,
      { fills } = its ?? {},
      isSend = saidToCard(words) === 'send'
    if (!its) return false
    const target = its.target ?? pinned
    if (fills) {
      const to = saidToGap(fills.its, fills.gap, words)
      if (to?.words) void fill(fills.made, fills.its, to.words, target)
      else if (to) aside(createElement(Reply, null, to.says))
      else if (isSend) aside(createElement(Reply, null, saysOpen(fills.gap)))
      else return false
      return true
    }
    const { got, asked, was } = its,
      at = whichOffered(
        words,
        namesOf(got).map((says) => ({ says })),
      )
    if (at === undefined) {
      if (isSend) aside(createElement(Reply, null, 'Pick one first.'))
      return isSend
    }
    if (got.is === 'choose') void offer({ asked: { ...asked, to: got.to[at]! }, target })
    else pick(got.offered[at]!, got, was, target)
    return true
  }
  /** "What should I say?" With one of them in the box, it's about the others. */
  const lastPicked = () => {
    const last = theLast.now()?.id,
      note = things.find(({ id }) => id === last)
    return now.is === 'signing' && now.stays && note && lastInRef.current?.words === note.words && othersOf(note)
      ? asChange(note)
      : undefined
  }

  return {
    offeredRef,
    mayAskRef,
    handsInRef,
    looksItselfRef,
    beforeRef,
    stopsLooking,
    look,
    showOthers,
    askToSend,
    sendsBox,
    openPlace,
    ask,
    offer,
    byItself,
    toOffers,
    lastPicked,
  }
}
export type Answering = ReturnType<typeof useAnswers>
