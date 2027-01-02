// "What should I say?": a few answers to the message in front of them. By themselves only where they said so once. What becomes of the one they pick is in `use-names.ts`.
import { WHAT_TO_SAY, type ToAnswer } from '@kakite/core/asking/answers'
import { type Unseen } from '@kakite/core/asking/seeing'
import { Fault as AFault, asFault, FAULTS } from '@kakite/core/faults'
import { asChange, type Of } from '@kakite/core/kept/kept'
import { type Body } from '@kakite/core/kept/thing'
import { newStore } from '@kakite/core/store'
import { lookUp, othersOf, thinkOf } from '@kakite/ui/data/answering'
import { theLast } from '@kakite/ui/data/last'
import type { Made } from '@kakite/ui/data/making'
import { toldOnce } from '@kakite/ui/data/told'
import { begin } from '@kakite/ui/engine/jobs'
import { useFront } from '@kakite/ui/frame/front'
import { audienceNow } from '@kakite/ui/look/audience'
import { Line as Says } from '@kakite/ui/moments/line'
import { ToldCard } from '@kakite/ui/moments/told-card'
import { WAITS_FOR_NONE } from '@kakite/ui/moments/offered'
import { useEngine } from '@kakite/ui/use/provider'
import { useStore } from '@kakite/ui/use/store'
import { createElement, useEffect, useEffectEvent, useRef, useState } from 'react'
import type { LooksHow, Selected } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { CLOSED, IN_SHORT, toOf, withUnder } from './under.ts'
import { useBox } from './use-box.ts'
import { useNames } from './use-names.ts'
import type { Putting } from './use-put.ts'
import type { Seeing } from './use-screen.ts'
import type { Shape } from './use-shape.ts'

/** Asked so often, and then only You, "What I may see", still knows about it. */
const ASKED_TIMES = [1, 2, 3]
export const OFFERS = 'offers-'
const LOOK_THERE = /^(?:please )?look in my (?:apps|calendar|e?mails?)(?: for it)?[.!]?$/i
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
    show,
    next,
    line,
    meanwhile,
    hang,
    aside,
    orders,
    signIn,
    foldCamera,
    reading,
  } = shape
  const { lastInRef } = putting
  const { notSeen } = screen
  const engine = useEngine(),
    names = useNames(shape, putting),
    sendsBox = useBox(shape, names.refuse)
  /** Their hands came up in this round, so they're saying something of their own. And it looks by itself right now. */
  const handsInRef = useRef(0),
    looksItselfRef = useRef(false)
  /** The same window once more: nobody has to think twice. */
  const beforeRef = useRef<{ saw: string; its: Awaited<ReturnType<typeof thinkOf>> }>(undefined)
  /** Somebody thinks of answers to what was just signed to them, so the camera waits for those. */
  const [thinks] = useState(() => newStore(false)),
    isThinking = useStore(thinks)
  /** The line round the window goes, and what was drawn there before stays. */
  const stopsLooking = () => {
    looksItselfRef.current = false
    void mac.ask('draw', [], 'card', glassRef.current?.is === 'drawing')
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

  /** They were in no box. Whatever that app calls it, the place for their words can be opened for them, and the card is the yes. `isReply`: they or Kakite had looked at a message there. Then a rule looks for its button first. */
  const openPlace = async (
    words: string,
    note: Made['note'] | undefined,
    isReply: boolean,
    goOn: (target: string) => void,
  ) => {
    const target = isReply ? await names.opens(names.isToAll(note?.id)) : undefined
    if (target) return goOn(target)
    const there = `in ${appRef.current || 'the window'} in front of me`
    return ask(
      isReply
        ? `Open the reply to this message ${there}, and write my answer there.`
        : `Open the place for these words ${there}, such as a new message, a comment or a note, and write them there.`,
      { picked: words, ...(note && { to: toOf(note) }) },
    )
  }
  /** Something for a job of its own, that they pressed. Neither their words nor who it's to stand in `words`: a name can say anything. */
  const ask = async (words: string, its: { picked: string; to?: string | undefined }) => {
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
    const thought = await thinkOf(engine, asked).catch(asFault)
    if (mine !== roundRef.current) return
    stopsLooking()
    if (!(thought instanceof AFault)) {
      const { got, people } = thought
      if (got.offered.length) return hang(names.begins(got, { asked, target, people }), { about: asked.selected })
      return got.tried ? orders() : line(WAITS_FOR_NONE, { stays: 'long' })
    }
    const { code } = thought
    if (code === 'sign-in-first' || code === 'who-is-this') return signIn('Sign in to keep going.')()
    line(IN_SHORT[code] ?? 'That didn’t work.', {
      again: FAULTS[code].again || code === 'not-written' ? () => void offer({ asked, words, target }) : undefined,
      stays: 'long',
    })
  }

  const removeOffer = useEffectEvent(() => {
    if (looksItselfRef.current) stopsLooking()
    beforeRef.current = undefined
  })
  useEffect(() => {
    if (quiet) removeOffer()
  }, [quiet])
  /** Nobody asked for it. So whatever goes wrong, and when nothing waits for them there, it says nothing. `read`: what was just signed to them, when they selected it. */
  const byItself = async (read?: Selected) => {
    const audience = audienceNow()
    if (audience.quiet) return
    const mine = roundRef.current,
      isStill = () => audience === audienceNow() && mine === roundRef.current && handsInRef.current !== mine
    // Said now, and not when the page is drawn: it only looks for somebody who's here.
    const [{ when, offers }, isAllowed] = await Promise.all([mac.ask('sees'), mac.ask('types')])
    if (when !== 'always' || !isAllowed || offers === false || !isStill()) return
    if (offers === undefined) return read ? undefined : asksIfIMay()
    const asked = read ? { selected: read.words, app: appRef.current } : await looksItself(isStill)
    if (!asked) return
    const saw = JSON.stringify(
        'sees' in asked
          ? [asked.app, asked.sees.title, asked.sees.pieces.map(({ words, now: its }) => [words, its])]
          : asked,
      ),
      isHere = engine.me.whileHere(),
      its = beforeRef.current?.saw === saw ? beforeRef.current.its : await answersFor(asked, Boolean(read))
    // Whoever is here by now may be somebody else.
    if (!isHere() || audience !== audienceNow()) return
    if (its) beforeRef.current = { saw, its }
    if (mine === roundRef.current && looksItselfRef.current) stopsLooking()
    if (its?.got.offered.length && isStill()) {
      // It was signed to them. From here on they answer, and the camera stays for that.
      if (read) reading(false)
      setNow(
        withUnder({
          is: 'says',
          automatic: true,
          what: names.begins(its.got, { asked, people: its.people }),
          about: read?.words,
        }),
      )
    }
  }
  const answersFor = async (asked: ToAnswer, wasRead: boolean) => {
    thinks.set(wasRead)
    try {
      return await thinkOf(engine, { ...asked, byItself: true })
    } catch {
      return undefined
    } finally {
      thinks.set(false)
    }
  }
  const looksItself = async (isStill: () => boolean) => {
    looksItselfRef.current = true
    const seen = await mac.ask('look', 'itself').catch(() => CLOSED)
    if (!('unseen' in seen) && 'pieces' in seen && isStill()) return { sees: seen, app: appRef.current }
    looksItselfRef.current = false
    return undefined
  }
  const asksIfIMay = () => {
    if (!engine.camera.now().yes || !ASKED_TIMES.some((time) => toldOnce(`${OFFERS}${time}`))) return
    foldCamera()
    setNow(
      withUnder({
        is: 'says',
        automatic: true,
        what: createElement(ToldCard, {
          title: 'Shall I offer answers when there’s a message?',
          answers: [
            { says: 'Yes', does: () => mayOffer(true), isMain: true },
            { says: 'No', does: () => mayOffer(false) },
          ],
          close: next,
        }),
      }),
    )
  }
  const mayOffer = (offers: boolean) => {
    void mac.ask('setSees', { offers }).then(() => {
      if (offers) void byItself()
    })
    if (offers) next()
    else meanwhile('You can change it in You, under “What I may see”.')
  }

  /** Says whether it was about those. Everything else is an answer of their own. */
  const toOffers = (words: string) => {
    const asked = names.asked()
    if (asked && LOOK_THERE.test(words.trim())) {
      void look(asked)
      return true
    }
    return names.heard(words)
  }
  /** "What should I say?" With one of them in the box, it's about the others. */
  const toTheOthers = () => {
    const last = theLast.now()?.id,
      note = things.find(({ id }) => id === last)
    return Boolean(
      now.is === 'signing' &&
      now.stays &&
      note &&
      lastInRef.current?.words === note.words &&
      othersOf(note) &&
      names.again({ note: asChange(note) }),
    )
  }
  /** It was put another way, in its box. They stand there again, with what there is to say about it. */
  const changed = (made: Made, says: string) => {
    if (!(made.note.body as Body<'note'>).offered || !names.again(made)) return false
    if (says) aside(createElement(Says, { says, isBeside: true }))
    return true
  }

  return {
    handsInRef,
    isThinking,
    looksItselfRef,
    beforeRef,
    stopsLooking,
    forget: names.forget,
    sendsBox,
    openPlace,
    offer,
    byItself,
    toOffers,
    toTheOthers,
    changed,
  }
}
export type Answering = ReturnType<typeof useAnswers>
