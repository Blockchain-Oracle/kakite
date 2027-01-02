// The offered answers, once they're at the notch. One press, one number or its name, and the whole answer goes into the reply in the app itself. Another one takes its place there.
import { whichOffered, type Answers, type ToAnswer } from '@kakite/core/asking/answers'
import { whichAnswer } from '@kakite/core/cards/which-answer'
import { gapsIn, saidToCard, saidToGap } from '@kakite/core/cards/card'
import { bareName, type Body } from '@kakite/core/kept/thing'
import { newStore } from '@kakite/core/store'
import { asLetter, othersOf } from '@kakite/ui/data/answering'
import { makeAgain, withWords, type Made } from '@kakite/ui/data/making'
import { opensReply } from '@kakite/ui/engine/open-reply'
import { HAS_A_GAP } from '@kakite/ui/moments/gaps'
import { useEngine } from '@kakite/ui/use/provider'
import { useSave } from '@kakite/ui/use/things'
import { createElement, useRef, useState, type ReactNode } from 'react'
import { mac } from '../bridge.ts'
import { gapsThere, isToAll, NamesThere, readsAs, toWhom, whomIn, type There } from './names-there.tsx'
import { IN_SHORT } from './under.ts'
import type { Putting } from './use-put.ts'
import type { Shape } from './use-shape.ts'

const GOES = 'Sign “send” when it’s right',
  /** After "Reply" was pressed, its box takes a moment. */ BOX_COMES_MS = 4_000,
  LOOKS_AGAIN_MS = 120
const wait = (ms: number) =>
  new Promise((next) => {
    setTimeout(next, ms)
  })

export function useNames(shape: Shape, { lastInRef, put }: Putting) {
  const { roundRef, cursorRef, appRef, foldCamera, hang, hungRef, line } = shape
  const engine = useEngine(),
    save = useSave(),
    [there] = useState(() => newStore<There | undefined>(undefined)),
    whatRef = useRef<ReactNode>(undefined)
  const set = (more: Partial<There>) => {
    const its = there.now()
    if (its) there.set({ ...its, ...more })
  }
  const begins = (got: Answers, its: Partial<There> = {}) => {
    there.set({ got, people: [], to: 0, refused: 0, ...its })
    return (whatRef.current = createElement(NamesThere, { there, pick: (at) => void pick(at), to: whom, put: fill }))
  }
  const areHere = () => whatRef.current !== undefined && hungRef.current?.what === whatRef.current

  /** The reply, opened by the app's own button. Gives back its box. Where no rule is sure which button that is, they click there themselves, or somebody who thinks looks for it. */
  const opens = async (isAll: boolean): Promise<string | undefined> => {
    const mine = roundRef.current
    if (!(await opensReply(isAll))) return undefined
    for (let waited = 0; waited < BOX_COMES_MS && mine === roundRef.current; waited += LOOKS_AGAIN_MS) {
      const { cursor, app, target } = await mac.ask('here', true)
      if (cursor === 'box' && target) {
        cursorRef.current = cursor
        appRef.current = app
        return target
      }
      await wait(LOOKS_AGAIN_MS)
    }
    return undefined
  }
  /** Into the reply, or in the place of the one before. What's open in it stands there marked, and they're asked for it. */
  async function goesIn(made: Made) {
    const its = there.now(),
      mine = roundRef.current,
      { note, old } = made,
      isIn = old !== undefined && lastInRef.current?.words === old
    if (!its) return
    const target = isIn || cursorRef.current !== 'nowhere' ? its.target : await opens(isToAll(its))
    if (mine !== roundRef.current) return
    set({ made })
    await put(note.words, {
      target,
      goes: isIn ? 'ours' : 'there',
      ...(isIn && { old }),
      of: made,
      after: () => {
        foldCamera()
        stand()
      },
    })
  }
  /** They hang there, with the one that's in the box. `made`: it was put another way since. */
  const stand = (made = there.now()?.made, refused = 0) => {
    set({ made, isBusy: false, refused })
    const [gap] = made ? gapsIn(made.note) : []
    hang(whatRef.current, { asks: made && GOES, marks: gap, about: there.now()?.asked?.selected })
  }
  const pick = async (at: number) => {
    const its = there.now(),
      one = its?.got.offered[at]
    if (!its || !one || its.isBusy || its.at === at) return
    const { got, made } = its,
      next = asLetter(one, { ...got, isGroup: got.isGroup || isToAll(its) }, made?.note)
    void save(next.note).catch(() => {})
    set({ at, isBusy: true, refused: 0 })
    await goesIn(next)
  }
  const whom = (to: number) => set({ to })
  /** In another language the sentence round it may have to change too, so it's written there anew. */
  async function fill(words: string) {
    const its = there.now()?.made,
      mine = roundRef.current
    if (!its) return
    const { note, written } = its,
      { language } = note.body as Body<'note'>
    set({ isBusy: true, refused: 0 })
    if (!language) {
      const filled = withWords(note, words, readsAs(its))
      void save(filled).catch(() => {})
      return goesIn({ note: filled, old: note.words, ...(written && { written: { ...written, words } }) })
    }
    const anew = await makeAgain({
      engine,
      save,
      note,
      from: words,
      signed: readsAs(its),
      how: { tidy: 'little', language },
    })
    if (mine !== roundRef.current) return
    if (!anew.why) return goesIn({ ...anew, old: note.words })
    set({ isBusy: false })
    line(IN_SHORT[anew.why] ?? 'That didn’t work.', { again: () => void fill(words), stays: 'long' })
  }
  /** "Send", with something open in it. */
  const refuse = () => {
    const its = there.now()
    if (!its || !gapsThere(its.made).length) return line(HAS_A_GAP)
    return stand(its.made, its.refused + 1)
  }

  /** Says whether it was about those. Everything else is an answer of their own. */
  const heard = (words: string) => {
    const its = areHere() ? there.now() : undefined
    if (!its) return false
    const at = whichOffered(words, its.got.offered),
      to = whomIn(its).findIndex((name) => bareName(toWhom(name)) === bareName(words)),
      [gap] = gapsThere(its.made)
    if (at !== undefined) {
      if (at === its.at) stand()
      else void pick(at)
    } else if (to >= 0) {
      whom(to)
      stand()
    } else if (gap) {
      const filled = saidToGap(readsAs(its.made!), gap, words)
      if (filled?.words) {
        stand()
        void fill(filled.words)
      } else if (filled) line(filled.says)
      else if (saidToCard(words) === 'send') refuse()
      else return false
    } else if (!its.made && saidToCard(words) === 'send') stand()
    else return false
    return true
  }
  /** With one of them in the box, "What should I say?" is about the others. */
  const again = (made: Made) => {
    const got = othersOf(made.note)
    if (!got) return false
    if (there.now()?.made?.note.id !== made.note.id) begins(got, { at: whichAnswer(made.note.words, got.offered) })
    stand(made)
    return true
  }
  return {
    begins,
    areHere,
    asked: (): ToAnswer | undefined => (areHere() ? there.now()?.asked : undefined),
    /** The one they picked, and it goes to everybody in it. */
    isToAll: (note: string | undefined) => {
      const its = there.now()
      return Boolean(its && note && its.made?.note.id === note && isToAll(its))
    },
    opens,
    refuse,
    heard,
    again,
    forget: () => {
      there.set(undefined)
      whatRef.current = undefined
    },
  }
}
export type NamesAtNotch = ReturnType<typeof useNames>
