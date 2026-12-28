// What you just signed or typed. It's kept already, and here it becomes what you meant. Your own words are always one press away.
import { asFault, FAULTS } from '@kakite/core/faults'
import { baseOf, ENGLISH, isChecked, languageName } from '@kakite/core/languages'
import type { Person } from '@kakite/core/me'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { compareReadings, namesChanged } from '@kakite/core/signing/compare'
import { bareName, MOST_READ, newThing, nextOf, type Body, type Change } from '@kakite/core/things'
import type { Tone } from '@kakite/core/ways'
import type { Written } from '@kakite/core/writing'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { theLast } from '../data/last.ts'
import { bringBack, makeAgain, withWords, type How, type Made } from '../data/making.ts'
import { useMe, useWays } from '../data/me.ts'
import { asksHand, setCamera } from '../data/signing.ts'
import { asChange, isKind, thingsNow, useSave } from '../data/things.ts'
import { toldOnce } from '../data/told.ts'
import { Copy } from '../parts/copy.tsx'
import { Reply } from '../parts/reply.tsx'
import { Choice } from '../parts/settings.tsx'
import { TONES } from '../parts/tones.ts'
import { useNote } from './note.tsx'
import { isAboutPicture, Seen } from './seen.tsx'
import type { Keep } from './shape-context.ts'
import type { Signed } from './signing.tsx'
import { Go } from './where.tsx'
import { wordsIn, YourWords, type Doubt } from './your-words.tsx'

type Props = { note: Change; /** Typed, and not signed. */ typed: boolean; making: Promise<Made>; signed?: Signed | undefined; person: Person | undefined; /** There was a picture, and it was about that. */ hadPicture: boolean; enter: () => void; keep: Keep; done: () => void }

export function Kept(props: Props) {
  const { note, typed, making, signed, person, hadPicture, enter, keep, done } = props
  const [made, setMade] = useState<Made>()
  const settled = useEffectEvent((what: Made) => setMade(what))
  useEffect(() => { void making.then(settled) }, [making])

  // Signed in meanwhile, and there's nothing to say about it any more.
  const { data: me } = useMe(), isGuest = Boolean(person?.guest && me?.person?.guest), left = isGuest ? FREE_BEFORE_SIGN_IN - person!.worked : 0
  const [asks, setAsks] = useState(() => Boolean(signed) && asksHand())
  const is = made?.written?.is, isAbout = made && isAboutPicture(made, hadPicture), toSignIn = <button type="button" className="link" onClick={enter}>Sign in</button>
  return (
    <>
      {!made && <Reply small={typed ? 'Kept' : 'Writing it'} done={done}><span className="fixes still">{note.words}</span></Reply>}
      {made && (isAbout ? <Seen made={made} asked={note.words} keep={keep} done={done} /> : is === 'saved' ? <Saved made={made} note={note} done={done} /> : is === 'save' || is === 'teach' ? <Learned made={made} signed={note.words} done={done} /> : <Words {...props} made={made} />)}
      {made && asks && <WhichHand done={() => setAsks(false)} />}
      {isGuest && made && !asks && (isAbout ? left <= 1 : left > 0) && (
        <div className="reply after">
          <p className="fine">{left === 1 ? (isAbout ? 'One more, and then sign in to go on.' : 'One more, and then sign in to keep them.') : <>{toSignIn} {isAbout ? 'to go on.' : 'to keep it on every device.'}</>}</p>
        </div>
      )}
    </>
  )
}

/* ---------- your words, and everything that can still be different about them ---------- */

function Words({ note, typed, signed, done, made }: Props & { made: Made }) {
  const client = useQueryClient()
  const save = useSave()
  const tell = useNote()
  const { languages } = useWays()
  const [now, setNow] = useState(made)
  /** Exactly what was signed or typed. After "shorter", that's what the last one began as. */
  const [first, setFirst] = useState((made.note.body as Body<'note'>).signed ?? (made.note.id === note.id ? note.words : made.note.words))
  const [busy, setBusy] = useState(false)
  const [doubt, setDoubt] = useState<Doubt>()
  /** The second look at the film: going on, or it saw the same. */
  const [second, setSecond] = useState<'looking' | 'same' | 'done'>()

  const put = (next: Change, rest: Omit<Made, 'note'> = {}) => {
    setNow({ ...rest, note: next })
    void save(next).catch((error) => tell({ words: asFault(error).says }))
  }
  const again = async (from: string, began: string, how: How, is?: Written['is']) => {
    setBusy(true)
    const next = await makeAgain({ client, save, note: now.note, from, signed: began, how })
    setNow(next.written ? { ...next, written: { ...next.written, ...(is && { is }) } } : { ...now, ...next })
    setBusy(false)
  }
  /** What they signed was something else. */
  const anew = (to: string) => { setFirst(to); return again(to, to, typed ? { tidy: 'nothing' } : {}) }
  const { written, why, was, gone } = now, { words } = now.note, { language, english } = now.note.body as Body<'note'>
  /** What can be put right: a sign was misread into English, so it's fixed there, also when it went out in Spanish. */
  const mine = english ?? words, isAsSigned = !language && withoutEnd(words) === withoutEnd(first)

  const learn = async (old: string, fixed: string) => {
    const { lost, added } = namesChanged(old, fixed), [read] = lost, [name] = added
    if (lost.length !== 1 || added.length !== 1 || !read || !name) return
    const same = (await thingsNow(client)).filter(isKind('word')).find((one) => one.words === name)
    const word = same ? nextOf(asChange(same), { body: { read: [...new Set([...(same.body.read ?? []), read])].slice(-MOST_READ) } }) : newThing('word', name, { read: [read] })
    await save(word).catch(() => {})
    tell({ words: `I’ll spell ${name} like that from now on`, undo: () => void save(nextOf(word, same ? { body: same.body } : { gone: true })).catch(() => {}) })
  }
  const change = (to: string, whole: boolean) => {
    if (whole) return void anew(to)
    void learn(mine, to)
    if (language) return void again(to, first, { tidy: 'little', language }, written?.is)
    // A word was read wrong. What you first signed is still what you first signed.
    put(withWords(now.note, to, first), written && { written: { ...written, words: to, look: written.look.filter((part) => to.includes(part)) } })
  }
  const lookAgain = async (film: Signed) => {
    setSecond('looking')
    try {
      const other = await film.lookAgain(), isSame = !other || wordsIn(other).join(' ') === wordsIn(first).join(' ')
      if (!isSame) setDoubt({ words: compareReadings(first, other).onlyInFirst, other })
      setSecond(isSame ? 'same' : 'done')
    } catch (error) { setSecond(undefined); tell({ words: asFault(error).says }) }
  }
  const settle = (isOther: boolean) => { const other = doubt?.other; setDoubt(undefined); if (isOther && other) void anew(other) }

  /** It wasn't about the last one. That goes back to how it was, and what they signed is a note of its own. */
  const keepSigned = () => {
    if (!gone) return
    if (was) void save(nextOf(now.note, { words: was.words, body: was.body })).catch(() => {})
    const mineAgain = bringBack(gone, note.words)
    theLast.is(mineAgain.id)
    setFirst(note.words)
    put(mineAgain)
  }
  /** What Kakite made, when they've gone back to their own words. */
  const madeIt = written && isAsSigned && written.words !== first && written.is !== 'last' && written.is !== 'back' ? written : undefined
  const others = [...new Set([...languages, ...(language ? [ENGLISH] : [])])].filter((one) => baseOf(one) !== baseOf(language ?? ENGLISH))
  const into = (to: string) => {
    if (to !== ENGLISH || english === undefined) return void again(mine, first, { tidy: 'little', language: to, ...(written?.tone && { tone: written.tone }) }, written?.is)
    put(withWords(now.note, english, first), written && { written: { ...written, words: english } })
  }
  /** A letter is written anew from what they asked for. Something they changed starts from how it is now. */
  const sound = (tone: Tone) => void again(written?.is === 'write' ? first : mine, first, { tone, ...(language && { language }) }, written?.is)
  const canSound = !busy && !isAsSigned && (written?.is === 'write' || written?.is === 'change') && written.tone
  return (
    <YourWords small={headline(busy, written, isAsSigned, language, gone !== undefined)} done={done} words={mine} over={language ? { words, language } : undefined} still={busy} look={isAsSigned ? [] : (written?.look ?? [])} doubt={busy ? undefined : doubt} change={change} lookAgain={signed && !second ? () => void lookAgain(signed) : undefined} settle={settle}>
      {why && !busy && <p className="fine">{FAULTS[why].says}</p>}
      {second === 'looking' && <p className="fine">I’m looking again. About half a minute.</p>}
      {second === 'same' && !busy && <p className="fine">I looked again, and it says the same.</p>}
      {written?.is === 'back' && !busy && <p className="fine">There’s nothing before this one.</p>}
      {written?.is === 'more' && !busy && <p className="fine">I can’t do that yet, so I kept it in your <Go className="link" to={['library']}>Library</Go>.</p>}
      {language && !busy && <Unchecked key={language} language={language} />}
      {written && written.left.length > 0 && !isAsSigned && <p className="fine">I left out: {written.left.map(asWritten).join(', ')}.</p>}
      {canSound && <Choice className="choice" name="How it sounds" of={TONES} now={canSound} change={sound} />}
      {!busy && (
        <div className="gap">
          <Copy className="dark white" words={words} />
          {others.map((one) => <button key={one} type="button" className="dark" onClick={() => into(one)}>In {languageName(one)}</button>)}
          {!isAsSigned && !language && !was && <button type="button" className="dark" onClick={() => put(withWords(now.note, first, first), written && { written })}>My own words</button>}
          {was && !isAsSigned && <button type="button" className="dark" onClick={() => put(nextOf(now.note, { words: was.words, body: was.body }))}>The one before</button>}
          {gone && <button type="button" className="dark" onClick={keepSigned}>Keep “{shortly(note.words)}”</button>}
          {madeIt && <button type="button" className="dark" onClick={() => put(withWords(now.note, madeIt.words, first, madeIt), { written: madeIt })}>Yours</button>}
          {why && FAULTS[why].again && <button type="button" className="dark" onClick={() => void anew(first)}>Try again</button>}
        </div>
      )}
    </YourWords>
  )
}

/** Said once for each language, on each device. */
function Unchecked({ language }: { language: string }) {
  const [says] = useState(() => !isChecked(language) && toldOnce(`unchecked:${baseOf(language)}`))
  return says && <p className="fine">Nobody who reads {languageName(language)} has checked mine yet. The English is what you meant.</p>
}

/* ---------- they told Kakite something about themselves ---------- */

const InQuotes = ({ children }: { children: ReactNode }) => <b className="named">“{children}”</b>

function Saved({ made: { written, gone }, note, done }: { made: Made; note: Change; done: () => void }) {
  const save = useSave(), tell = useNote(), [picked, setPicked] = useState<{ name: string; words: string }>()
  const { words, which, name = '' } = written!, text = which ? picked : { name, words }
  const keepSigned = () => { if (gone) void save(bringBack(gone, note.words)).then(() => tell({ words: 'Kept' }), (error) => tell({ words: asFault(error).says })); done() }
  // Signing only its name can't have meant anything else.
  const keep = gone && bareName(name) !== bareName(note.words) && <button type="button" className="dark" onClick={keepSigned}>Keep “{shortly(note.words)}”</button>
  if (!text) return <Reply done={done} more={<div className="gap">{which?.map((one, i) => <button key={i} type="button" className="dark" onClick={() => setPicked(one)}>{nameOf(one, which)}</button>)}{keep}</div>}>Which one?</Reply>
  return <Reply small={text.name} done={done} more={<div className="gap"><Copy className="dark white" words={text.words} />{keep}</div>}><span className="fixes">{text.words}</span></Reply>
}

function Learned({ made: { note, was, written, gone }, signed, done }: { made: Made; signed: string; done: () => void }) {
  const save = useSave(), tell = useNote(), isText = note.kind === 'text', { name } = note.body as Body<'text' | 'voice'>
  /** Perhaps it was never meant to be saved. So what they signed is a note again. */
  const undo = () => {
    const back = [was ? nextOf(note, { words: was.words }) : nextOf(note, { gone: true }), ...(gone ? [bringBack(gone, signed)] : [])]
    void Promise.all(back.map((change) => save(change))).catch((error) => tell({ words: asFault(error).says }))
    done()
  }
  if (written?.is === 'save' && note.kind === 'note') return <Reply small={note.words} done={done}>What should I save? Sign it, and then “save that as {name}”.</Reply>
  return (
    <Reply small={<>{was ? 'Changed.' : 'Saved.'} Sign <InQuotes>{name}</InQuotes> {isText ? 'to use it.' : 'and I write like this.'}</>} done={done} more={<div className="gap"><button type="button" className="dark white" onClick={done}>Good</button><Go className="dark" to={['you', isText ? 'texts' : 'writing']} onClick={done}>Change it</Go><button type="button" className="dark" onClick={undo}>Undo</button></div>}>
      <span className="fixes">{note.words}</span>
    </Reply>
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

/** A full stop at the end is no change. */
const withoutEnd = (words: string) => words.trim().replace(/[.!?]+$/, '')
/** Enough to know which one it is. A word is only cut when it's all there is. */
const SHORTLY = 22
export function shortly(words: string) {
  const line = withoutEnd(words).replaceAll(/\s+/g, ' ')
  if (line.length <= SHORTLY) return line
  const end = line.lastIndexOf(' ', SHORTLY)
  return `${line.slice(0, end > 0 ? end : SHORTLY).replace(/[,;:]$/, '')}…`
}
/** Two texts can have the same name. Then it's how they begin. */
export const nameOf = ({ name, words }: { name: string; words: string }, among: { name: string }[]) => (among.filter((one) => bareName(one.name) === bareName(name)).length > 1 ? shortly(words) : name)
const asWritten = (fact: string) => fact.charAt(0).toUpperCase() + fact.slice(1)

function headline(busy: boolean, written: Written | undefined, isAsSigned: boolean, language: string | undefined, isBefore: boolean) {
  if (busy) return 'Writing it'
  const inIt = language ? ` in ${languageName(language)}` : ''
  if (written?.is === 'last' || (written?.is === 'back' && isBefore)) return 'Your last one'
  if (written && !isAsSigned && written.name) return written.name
  if (written?.is === 'write' && !isAsSigned) return `I wrote this for you${inIt}`
  if (written?.is === 'change') return `Changed${inIt}`
  return `Kept${inIt}`
}
