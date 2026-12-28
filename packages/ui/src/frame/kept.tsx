// What you just signed or typed. It's kept already, and here it becomes the English you meant. Your own words are always one press away.
import { asFault, FAULTS, type FaultCode } from '@kakite/core/faults'
import type { Person } from '@kakite/core/me'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { compareReadings } from '@kakite/core/signing/compare'
import { nextOf, type Change } from '@kakite/core/things'
import type { Tidy } from '@kakite/core/ways'
import type { Written } from '@kakite/core/writing'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState } from 'react'
import { useMe } from '../data/me.ts'
import { asksHand, setCamera } from '../data/signing.ts'
import { writeIt } from '../data/writing.ts'
import { useSave } from '../data/things.ts'
import { Copy } from '../parts/copy.tsx'
import { useNote } from './note.tsx'
import type { Signed } from './signing.tsx'
import { wordsIn, YourWords, type Doubt } from './your-words.tsx'

/** How the note stands after the writing, or why there was none. */
export type Made = { note: Change; written?: Written; why?: FaultCode }

/** The words as they were signed go along beside what was made of them. */
const withWords = (note: Change, words: string, signed: string) => nextOf(note, { words, body: words === signed ? {} : { signed } })

type Making = { client: QueryClient; save: (change: Change) => Promise<unknown>; note: Change; signed: string; tidy?: Tidy | undefined; /** The note's own way to the server. What's made of it comes after it. */ first?: Promise<unknown> }
/** Writes it out and keeps that too. It never fails: then the note is as it was signed, and says why. */
export async function make({ client, save, note, signed, tidy, first }: Making): Promise<Made> {
  try {
    const written = await writeIt(client, signed, tidy)
    if (written.words === note.words) return { note, written }
    const next = withWords(note, written.words, signed)
    // Kept on the device either way, and sent as soon as it can be.
    await first?.catch(() => {})
    await save(next).catch(() => {})
    return { note: next, written }
  } catch (error) {
    return { note, why: asFault(error).code }
  }
}

type Props = { note: Change; /** Typed, and not signed. */ typed: boolean; making: Promise<Made>; signed?: Signed | undefined; person: Person | undefined; enter: () => void; done: () => void }

export function Kept({ note, typed, making, signed, person, enter, done }: Props) {
  const client = useQueryClient()
  const save = useSave()
  const tell = useNote()
  /** Exactly what was signed or typed. */
  const [first, setFirst] = useState(note.words)
  const [now, setNow] = useState<Made>({ note })
  const [busy, setBusy] = useState(true)
  const [doubt, setDoubt] = useState<Doubt>()
  /** The second look at the film: going on, or it saw the same. */
  const [second, setSecond] = useState<'looking' | 'same' | 'done'>()
  const [asks, setAsks] = useState(() => Boolean(signed) && asksHand())
  const settled = useEffectEvent((made: Made) => { setNow(made); setBusy(false) })
  useEffect(() => { void making.then(settled) }, [making])

  const put = (next: Change, rest: Omit<Made, 'note'> = {}) => {
    setNow({ note: next, ...rest })
    void save(next).catch((error) => tell({ words: asFault(error).says }))
  }
  const again = async (words: string) => {
    setBusy(true)
    setFirst(words)
    const from = words === now.note.words ? now.note : withWords(now.note, words, words)
    setNow(await make({ client, save, note: from, signed: words, tidy: typed ? 'nothing' : undefined }))
    setBusy(false)
  }
  const change = (words: string, whole: boolean) => {
    if (whole) return void again(words)
    // A word was read wrong. What you first signed is still what you first signed.
    const { written } = now
    put(withWords(now.note, words, first), written && { written: { ...written, words, look: written.look.filter((part) => words.includes(part)) } })
  }
  const lookAgain = async (film: Signed) => {
    setSecond('looking')
    try {
      const other = await film.lookAgain(), isSame = !other || wordsIn(other).join(' ') === wordsIn(first).join(' ')
      if (!isSame) setDoubt({ words: compareReadings(first, other).onlyInFirst, other })
      setSecond(isSame ? 'same' : 'done')
    } catch (error) { setSecond(undefined); tell({ words: asFault(error).says }) }
  }
  const settle = (isOther: boolean) => { const other = doubt?.other; setDoubt(undefined); if (isOther && other) void again(other) }

  const { written, why } = now, { words } = now.note, isAsSigned = words === first
  /** What Kakite made, when they've gone back to their own words. */
  const made = written && written.words !== first && isAsSigned ? written.words : undefined
  // Signed in meanwhile, and there's nothing to say about it any more.
  const { data: me } = useMe(), left = person?.guest && me?.person?.guest ? FREE_BEFORE_SIGN_IN - person.worked : 0
  return (
    <>
      <YourWords small={says(busy && !typed, written, isAsSigned)} done={done} words={words} still={busy} look={isAsSigned ? [] : (written?.look ?? [])} doubt={busy ? undefined : doubt} change={change} lookAgain={signed && !second ? () => void lookAgain(signed) : undefined} settle={settle}>
        {why && !busy && <p className="fine">{FAULTS[why].says}</p>}
        {second === 'looking' && <p className="fine">I’m looking again. About half a minute.</p>}
        {second === 'same' && !busy && <p className="fine">I looked again, and it says the same.</p>}
        {(written?.is === 'more' || written?.is === 'last') && !busy && <p className="fine">I can’t do that yet, so I kept it.</p>}
        {written && written.left.length > 0 && !isAsSigned && <p className="fine">I left out: {written.left.map(asWritten).join(', ')}.</p>}
        {!busy && (
          <div className="gap">
            <Copy className="dark white" words={words} />
            {!isAsSigned && <button type="button" className="dark" onClick={() => put(withWords(now.note, first, first), written && { written })}>My own words</button>}
            {made && <button type="button" className="dark" onClick={() => put(withWords(now.note, made, first), written && { written })}>Yours</button>}
            {why && FAULTS[why].again && <button type="button" className="dark" onClick={() => void again(first)}>Try again</button>}
          </div>
        )}
      </YourWords>
      {asks && !busy && !doubt && <WhichHand done={() => setAsks(false)} />}
      {left > 0 && !busy && !asks && (
        <div className="reply after">
          <p className="fine">{left === 1 ? 'One more, and then sign in to keep them.' : <><button type="button" className="link" onClick={enter}>Sign in</button> to keep it on every device.</>}</p>
        </div>
      )}
    </>
  )
}

/** Two turns with the left hand, and they never said so. It's asked once on each device: a phone may only be in the way of the other one. */
function WhichHand({ done }: { done: () => void }) {
  useEffect(() => setCamera({ asked: true }), [])
  return (
    <div className="reply after">
      <p className="fine">Do you sign with your left hand?</p>
      <div className="gap">
        <button type="button" className="dark white" onClick={() => { setCamera({ hand: 'left' }); done() }}>Yes</button>
        <button type="button" className="dark" onClick={() => { setCamera({ hand: 'right' }); done() }}>No</button>
      </div>
    </div>
  )
}

const asWritten = (fact: string) => fact.charAt(0).toUpperCase() + fact.slice(1)

function says(busy: boolean, written: Written | undefined, isAsSigned: boolean) {
  if (busy) return 'Writing it'
  return written?.is === 'write' && !isAsSigned ? 'I wrote this for you' : 'Kept'
}
