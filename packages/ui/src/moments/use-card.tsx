// Everything that can be done with one or more cards: your yes and its five seconds, taking it back, the second reading, the bin.
import { isOld, saidToCard, type ToCards } from '@kakite/core/cards/card'
import { asFault, type FaultCode } from '@kakite/core/faults'
import type { MyCard } from '@kakite/core/kept/kept'
import { addressOf } from '@kakite/core/places'
import { answerTo, replaceChoice } from '@kakite/core/signing/disputes'
import { use, useEffect, useEffectEvent, useRef, useState } from 'react'
import { revision } from '../engine/leaves.ts'
import { useIsNotch, useWhere } from '../parts/which-window.tsx'
import { useClock } from '../use/clock.ts'
import { useIsStill } from '../use/is-still.ts'
import { useApproval } from '../use/leaves.ts'
import { useNote } from '../use/note.ts'
import { useEngine } from '../use/provider.tsx'
import { useToCards } from '../use/things.ts'
import { isSend, names, thrownAway } from '@kakite/core/cards/says'
import { Disagreement, useWordChange } from './dispute.tsx'
import { PartOf, useShape } from '../frame/shape-context.ts'

/** It changed under their finger. For so long nothing is sent, so they press what they've read. */
export const RESTS_MS = 1_200
const TICKS_MS = 200,
  LOOKS_AGAIN_MS = 60_000
const isCutOff = (code: FaultCode) => code === 'cant-reach-us' || code === 'no-internet'

/** Moves on by itself, and quickly while something counts. */
export const useCardClock = (isMoving: boolean) => useClock(isMoving ? TICKS_MS : LOOKS_AGAIN_MS)

/** Everything that can be done with one or more cards. What goes wrong is said at the bottom, and the card shows how it is now. */
export function useDoes(cards: MyCard[], key: string, selected = cards) {
  const engine = useEngine(),
    { go, place } = useWhere(),
    isNotch = useIsNotch(),
    /** One of several who wait for an answer: it stands there itself too. */ isPart = use(PartOf) !== undefined,
    staysInSight = (cards.length === 1 && isPart) || (place === 'home' && !isNotch)
  const wordChange = useWordChange()
  const [nudge, hop] = useState(0),
    [deferred, defer] = useState(0)
  const choosing = useRef(false),
    isStill = useIsStill()
  const disputed = cards.find(
    (c) => c.doubt && (c.stands === 'sent' || c.stands === 'counting' || selected.includes(c)),
  )
  const question = disputed?.doubt
  const identity = question
    ? JSON.stringify([disputed.id, disputed.print, question.from, question.first, question.other])
    : ''
  const toCards = useToCards(),
    tell = useNote(),
    { keep } = useShape()
  const [busy, setBusy] = useState(false),
    [isFromBefore, setIsFromBefore] = useState(false)
  const approval = useApproval(cards, key, identity)
  const act = async (asked: ToCards) => {
    setBusy(true)
    try {
      return await toCards(asked)
    } catch (error) {
      const { code, says } = asFault(error)
      // This device's clock is wrong, and our server's isn't. So it's asked here too.
      if (code === 'card-old') setIsFromBefore(true)
      // The answer got lost, and perhaps only the answer. Nobody knows then what our server did.
      tell({ words: isCutOff(code) ? 'I can’t reach Kakite right now, so I don’t know if that worked.' : says })
      return undefined
    } finally {
      setBusy(false)
    }
  }
  const yes = (which: MyCard[], old: boolean) => approval.start(which, old, act)
  // Send accepts only the visible reading. Any further question still gates release.
  const pressed = async (which: MyCard[], send: () => void) => {
    if (choosing.current) return
    if (question && disputed && which.includes(disputed)) {
      if (deferred) return
      choosing.current = true
      approval.cancel()
      const accepted = await approval.answer(
        identity,
        (signal) => engine.reviews.answer(disputed, question, undefined, signal),
        key,
      )
      choosing.current = false
      if (!accepted || !isStill()) return
    }
    send()
  }
  const resolve = async (other: boolean, mine?: (to: string) => void) => {
    if (!disputed || !question || choosing.current || busy || deferred) return
    const card = disputed,
      stillHere = engine.me.whileHere()
    const sent = card.stands === 'sent',
      counting = card.stands === 'counting'
    if (counting && !approval.owns(card)) {
      tell({ words: 'Stop the countdown first.' })
      return
    }
    choosing.current = true
    let changed: MyCard | undefined
    const save = async () => {
      if (!isStill() || !stillHere()) return
      const words = replaceChoice(card.words, question)
      if (!sent) {
        mine?.(words)
        wordChange.begin(card.id, words, question)
      }
      const [fresh] =
        (await act(
          sent ? { do: 'correct', ...revision(card), words } : { do: 'clarify', ...revision(card), words, counting },
        )) ?? []
      changed = fresh
      return fresh
    }
    try {
      const accepted = await approval.answer(identity, () =>
        engine.reviews.answer(
          card,
          question,
          !other
            ? undefined
            : async () => {
                if (sent) return save()
                await approval.revise(
                  card,
                  save,
                  (fresh) =>
                    void yes(
                      selected.filter(isSend).map((c) => (c.id === card.id ? fresh : c)),
                      isFromBefore || selected.some((c) => isOld(c)),
                    ),
                  selected,
                )
                return changed
              },
        ),
      )
      if (accepted && sent && stillHere() && isStill()) {
        if (changed) go(addressOf('home', changed.id))
        else if (cards.length === 1) go(addressOf('home'))
      }
    } finally {
      choosing.current = false
    }
  }
  const decide = (mine?: (to: string) => void) => {
    if (!question || !disputed || deferred) return {}
    return {
      seen: key + identity,
      choose(words: string) {
        const answer = answerTo(question, words)
        if (answer) void resolve(answer === 'other', mine)
        else if (saidToCard(words, true)) {
          if ((approval.busy() || disputed?.stands === 'sent') && saidToCard(words, true) === 'send') {
            hop((i) => i + 1)
            return true
          }
          return false
        } else hop((i) => i + 1)
        return true
      },
    }
  }
  const ask = (card: MyCard, mine?: (to: string) => void) =>
    card.id === disputed?.id && question && !deferred ? (
      <Disagreement
        key={identity}
        choice={question}
        sent={card.stands === 'sent'}
        nudge={nudge}
        disabled={busy || (card.stands === 'counting' && !approval.owns(card))}
        press={(other) => void resolve(other, mine)}
      />
    ) : null
  const back = async () => {
    if (approval.busy()) {
      approval.cancel()
      return
    }
    const pending = cards.filter((card) => card.stands === 'counting' && card.until === undefined)
    if (!pending.length || approval.view.finishing) return
    const now = await act({ do: 'stop', cards: pending.map(revision) }),
      [late] = now?.filter(({ stands }) => stands === 'sending' || stands === 'sent') ?? []
    if (late)
      tell({
        words: 'Too late, it’s gone',
        ...(late.to.length && {
          act: {
            says: 'Write “ignore that”',
            does: () => void keep(`Write to ${names(late)}: sorry, please ignore my last message.`),
          },
        }),
      })
  }
  /** They've begun to sign or type. */
  const hold = () => {
    if (approval.busy()) approval.cancel()
    else void back()
  }
  const hands = () => {
    // A different device owns the clock. We can withdraw its exact approval,
    // but cannot safely pause or resume its timer from here.
    if (!approval.busy() && cards.some((c) => c.stands === 'counting')) void back()
    const finish = approval.hold()
    if (!question) defer((n) => n + 1)
    return (words?: string) => {
      if (!question) defer((n) => n - 1)
      finish(words)
    }
  }
  /** All of them at once, or only this one. Undo brings back exactly the ones that went. */
  const drop = async (...which: MyCard[]) => {
    approval.stop()
    const [first, ...others] = which
    if (!first) return
    const also = others.map(({ id, attempt }) => ({ id, attempt })),
      isGone = await act({ do: 'drop', id: first.id, attempt: first.attempt, also })
    // It stands there itself a moment longer, with the same arrow.
    if (!isGone || (staysInSight && which.length === cards.length)) return
    tell({
      words: !others.length || first.forGood ? thrownAway(first) : 'Thrown away',
      isBin: !first.forGood,
      undo: () => void act({ do: 'undrop', id: first.id, also: others.map(({ id }) => ({ id })) }),
    })
  }
  return {
    busy,
    isFromBefore,
    act,
    yes,
    pressed,
    back,
    hold,
    hands,
    drop,
    approval,
    view: approval.view,
    ask,
    decide,
    swap: wordChange.show,
    question: !deferred ? question : undefined,
    nudge: () => hop((n) => n + 1),
  }
}

/** Escape takes it back, for as long as it counts. */
export function useCardKeys(canUndo: boolean, back: () => void, send?: (() => void) | undefined) {
  const isOn = canUndo || Boolean(send)
  const pressed = useEffectEvent((press: KeyboardEvent) => {
    if (press.defaultPrevented || press.isComposing || press.repeat) return
    if (press.key === 'Escape' && canUndo) {
      press.preventDefault()
      back()
    }
    if (press.key !== 'Enter' || !(press.metaKey || press.ctrlKey) || !send) return
    if (press.target instanceof Element && press.target.closest('textarea,input,[contenteditable=true]')) return
    press.preventDefault()
    send()
  })
  useEffect(() => {
    if (!isOn) return
    const hear = (press: KeyboardEvent) => pressed(press)
    // On the window, so it hears the key before anybody else on the page: the signer goes away on Escape too, and this can't wait.
    window.addEventListener('keydown', hear, { capture: true })
    return () => window.removeEventListener('keydown', hear, { capture: true })
  }, [isOn])
}
