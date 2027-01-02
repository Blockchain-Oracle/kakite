// What can become of your words once they lie there: a name on them, another version, one word put right, the bin. What it looks like is in `letter.tsx`.
import { gapsIn, saidToCard, saidToGap } from '@kakite/core/cards/card'
import { asFault, FAULTS } from '@kakite/core/faults'
import { asChange } from '@kakite/core/kept/kept'
import { nextOf, shortly, withoutEnd, type Body, type Change } from '@kakite/core/kept/thing'
import { isPerson } from '@kakite/core/memory/keeping'
import { toWhomIn } from '@kakite/core/sentence/to-whom'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { theLast } from '../data/last.ts'
import { asDeleted, asWent, bringBack, goBack, isDraft, withWords, type Made } from '../data/making.ts'
import { versionsOf } from '../data/versions.ts'
import { inEnglish, putBackIn, whichWord, withoutThose } from '../data/written-says.ts'
import type { Signed } from '../engine/signed.ts'
import { writeIt } from '../engine/writing.ts'
import { useEnter } from '../frame/enter.tsx'
import { useInFront, useParts, useShape } from '../frame/shape-context.ts'
import { useThrowsAway } from '../use/bin.ts'
import { notYet, useNote } from '../use/note.ts'
import { useEngine } from '../use/provider.tsx'
import { NOT_IN, usePutsIn } from '../use/put-in.ts'
import { useLearnsNames } from '../use/spelling.ts'
import { useSave, useThings } from '../use/things.ts'
import type { Act } from './line.tsx'

export const TO_WHOM = 'Who is it for?'

export type LetterProps = {
  made: Made
  /** Exactly what they signed or typed for it. */ first: string
  /** The film of that, for as long as it's there. */ signed?: Signed | undefined
  /** A name is on it. It gives back once it's on its way to a card that waits for their yes. */ goes: (
    letter: Change,
    to: string,
  ) => Promise<void>
  /** It doesn't lie there any more. */ done: () => void
}
/** One line at the most. What could be wrong comes first. */
type Says = {
  says: string
  acts: Act[]
  /** Which of two words they signed, with the film of it. */ two?: Two
}
type Two = { was: string; other: string; film: Blob; range?: { start: number; end: number } }

const toOf = ({ body }: Change) => (body as Body<'note'>).to ?? ''

export function useLetter({ made, first, signed, goes, done }: LetterProps) {
  const engine = useEngine(),
    save = useSave(),
    tell = useNote(),
    enter = useEnter(),
    throwsAway = useThrowsAway(),
    learns = useLearnsNames(),
    parts = useParts(),
    putsIn = usePutsIn(),
    { keep } = useShape(),
    { things, remembered } = useThings()
  const [now, setNow] = useState(made),
    [busy, setBusy] = useState(false),
    /** So many times it didn't go on because something's open in it. */ [refused, setRefused] = useState(0),
    [name, setName] = useState(toOf(made.note)),
    [typed, type] = useState<string>(),
    [two, setTwo] = useState<Two>(),
    /** It was written into a box that doesn't say what's in it. */ [isUnseen, setIsUnseen] = useState(false),
    /** They've looked at what it asked about, and it's fine. */
    [isFine, setIsFine] = useState(false)
  const toField = useRef<HTMLInputElement>(null),
    /** Said once for each language: nobody has checked it. */
    [unchecked] = useState(() => inEnglish({ language: (made.note.body as Body<'note'>).language }))

  // Another device changed it. Then that's what lies here.
  const there = things.find(({ id }) => id === now.note.id),
    theirs = there && asChange(there)
  if (theirs && theirs.mark !== now.note.mark && !now.note.saw.includes(theirs.mark)) {
    setNow({ note: theirs })
    setName(toOf(theirs))
  }

  const { note, written, why, gone } = now,
    { words } = note,
    body = note.body as Body<'note'>,
    { language, english } = body,
    /** With a name on it, it waits on Home. */ draft = isDraft(note),
    /** What they meant, in the language it was signed in. */ meant = english ?? words,
    gaps = !body.went && !busy ? gapsIn({ words: meant }) : [],
    [gap] = gaps
  const put = (next: Change, rest: Omit<Made, 'note'> = {}) => {
    setNow({ ...rest, note: next })
    theLast.is(next.id)
    void save(next).catch((error) => tell(notYet(error)))
  }

  /* ---------- a name on it ---------- */

  const named = (to: string) => {
    const { went: _, ...rest } = body
    return nextOf(note, { body: { ...rest, to } })
  }
  const go = async (to: string) => {
    const its = to.trim()
    if (busy || !its) return toField.current?.focus()
    if (gap) return setRefused((times) => times + 1)
    const letter = named(its)
    setName(its)
    put(letter, now)
    setBusy(true)
    try {
      await goes(letter, its)
    } catch (error) {
      const fault = asFault(error)
      if (fault.code === 'sign-in-first') enter()
      else tell(notYet(fault))
    }
    setBusy(false)
  }
  /** They typed a name and looked at something else. It waits on Home with it. */
  const keepName = () => {
    const its = name.trim()
    if (its && its !== body.to) put(named(its), now)
  }

  /* ---------- other words ---------- */

  const change = (to: string) =>
    put(withWords(note, to, first, { language }), written && { written: { ...written, words: to, look: [] } })
  const keepTyped = () => {
    const to = typed?.trim()
    type(undefined)
    if (!to || to === words) return
    if (signed) void learns(words, to)
    change(to)
  }
  /** In another language the sentence round it may be another one too, so it's written there anew. */
  const fill = async (to: string) => {
    if (!language) return change(to)
    setBusy(true)
    try {
      const its = await writeIt(engine, to, { tidy: 'little', language })
      put(withWords(note, its.words, first, { language, english: its.english ?? to }))
    } catch (error) {
      tell({ words: asFault(error).says })
    }
    setBusy(false)
  }
  const turn = (at: number) => {
    const other = goBack(note, at)
    if (other) put(other.note, { ...(gone && { gone }) })
  }
  /** It wasn't about this one. That goes back to how it was, and what they signed is a note of its own. */
  const writeInstead = () => {
    if (!gone) return
    if (now.was) void save(nextOf(note, { words: now.was.words, body: now.was.body })).catch(() => {})
    put(bringBack(gone, first))
  }
  /** In another app by now, or on its way there. */
  const went = (how: 'copied' | 'typed') => {
    setIsUnseen(false)
    if (draft) put(asWent(note, how), now)
  }
  const putIn = async () => {
    setBusy(true)
    const landed = await putsIn!(words)
    setBusy(false)
    if (landed === 'in') went('typed')
    else if (landed === 'unseen') setIsUnseen(true)
    else if (landed !== 'undone') tell({ words: NOT_IN[landed] })
  }
  const bin = () => {
    throwsAway(note)
    done()
  }
  const startsAgain = () => {
    void save(asDeleted(note)).catch(() => {})
    void keep(first, signed ? { signed } : { typed: true })
  }

  /* ---------- what there is to say about them ---------- */

  const [look] = written?.look ?? [],
    isUnsure = Boolean(look) && !language && !isFine && words.includes(look!)
  // It isn't sure of a word. Then what they signed is read once more, and the two are there to pick from.
  const whichTwo = useEffectEvent(async (): Promise<Two | undefined> => {
    if (!signed || !isUnsure) return undefined
    const its = await whichWord(engine, signed, () => words),
      [clip] = its ? await signed.clips() : []
    if (!its || !clip) return undefined
    const { film, inside } = clip
    return { ...its, film, ...(inside && { range: { start: inside.from, end: inside.to } }) }
  })
  useEffect(() => {
    void whichTwo().then(setTwo, () => {})
  }, [])

  const left = isFine ? [] : (written?.left ?? []),
    fine: Act = { says: 'That’s fine', does: () => setIsFine(true) }
  const says = ((): Says | undefined => {
    if (busy || gap || typed !== undefined) return undefined
    if (isUnseen)
      return {
        says: 'I can’t see if it went in. Is it there?',
        acts: [
          { says: 'It’s there', does: () => went('typed') },
          { says: 'It isn’t', does: () => setIsUnseen(false) },
        ],
      }
    if (why)
      return { says: FAULTS[why].says, acts: FAULTS[why].again ? [{ says: 'Try again', does: startsAgain }] : [] }
    if (two && !isFine && words.split(two.was).length === 2)
      return {
        says: `${two.was} or ${two.other}?`,
        two,
        acts: [
          { says: two.was, does: () => setIsFine(true) },
          { says: two.other, does: () => change(words.replace(two.was, () => two.other)) },
        ],
      }
    if (isUnsure) return { says: `Is “${shortly(look!)}” right?`, acts: [{ says: 'Yes', does: fine.does }] }
    if (left.length)
      return {
        says: withoutThose(left),
        acts: [
          { says: 'Put it back in', does: () => void keep(putBackIn(left), { typed: true, wants: 'change' }) },
          fine,
        ],
      }
    return undefined
  })()
  const versions = versionsOf(note)
  const asSigned =
    signed && !versions && !language && !body.offered && withoutEnd(words) !== withoutEnd(first) ? first : undefined

  /* ---------- what they sign about it ---------- */

  /** It lies where Kakite's answers go. So everything about it is said beside it, and never in its place. */
  const choose = (said: string, by?: Signed) => {
    if (busy) return false
    if (parts.press(said)) return true
    const what = saidToCard(said) ?? (by && saidToCard(said, true))
    if (what === 'send') {
      void go(name)
      return true
    }
    if (what === 'drop') {
      bin()
      return true
    }
    if (what === 'back' && !body.went) {
      tell({ words: draft ? 'Nothing went out. It waits on Home.' : 'Nothing went out.' })
      return true
    }
    const filled = gap && saidToGap(meant, gap, said)
    if (filled) {
      if (filled.words) void fill(filled.words)
      tell({ words: filled.says })
      return true
    }
    const to = toWhomIn(said, remembered.filter(isPerson))
    if (to) void go(to)
    return Boolean(to)
  }
  useInFront({ choose, said: () => undefined, seen: JSON.stringify([note.id, note.mark]), letter: note.id })

  return {
    note,
    words,
    meant,
    body,
    busy,
    gaps,
    refused,
    says,
    /** What to mark in the words. */ unsure: two && !isFine ? two.was : isUnsure ? look : undefined,
    small: [unchecked, english && `It says: ${english}`].filter(Boolean).join(' ') || undefined,
    name,
    setName,
    keepName,
    go,
    toField,
    typed,
    type,
    keepTyped,
    fill,
    versions,
    turn,
    asSigned: asSigned && (() => change(asSigned)),
    writeInstead: gone && versions?.at === 0 ? writeInstead : undefined,
    bin,
    copied: () => went('copied'),
    /** On a Mac, where Kakite may type. */ putIn: putsIn && !body.went && !gap ? () => void putIn() : undefined,
    partOf: parts.put,
  }
}
