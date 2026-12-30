// What you just signed or typed. It's kept already, and here it becomes what you meant. Your own words are always one press away.
import { asFault, FAULTS } from '@kakite/core/faults'
import { baseOf, ENGLISH, isChecked, languageName } from '@kakite/core/languages'
import type { Person } from '@kakite/core/me'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { compareReadings, namesChanged } from '@kakite/core/signing/compare'
import type { Answers } from '@kakite/core/answering'
import { gapsIn } from '@kakite/core/cards'
import { bareName, MOST_READ, newThing, nextOf, type Body, type Change } from '@kakite/core/things'
import type { Tone } from '@kakite/core/ways'
import type { Written } from '@kakite/core/writing'
import { useQueryClient } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { cannotSay, othersOf } from '../data/answering.ts'
import { theLast } from '../data/last.ts'
import { hasShare, type Gave } from '../data/give-out.ts'
import { asDraft, bringBack, isDraft, makeAgain, withWords, type How, type Made } from '../data/making.ts'
import { useMe, useWays } from '../data/me.ts'
import { askLeft, asksHand, setCamera } from '../data/signing.ts'
import { asChange, isKind, thingsNow, useSave } from '../data/things.ts'
import { toldOnce } from '../data/told.ts'
import { Copy } from '../parts/copy.tsx'
import { Reply } from '../parts/reply.tsx'
import { Choice } from '../parts/settings.tsx'
import { TONES } from '../parts/tones.ts'
import { AsksGap } from './gaps.tsx'
import { JobIn } from './job.tsx'
import { useNote } from './note.tsx'
import { isAboutPicture, Seen } from './seen.tsx'
import { Told, useTellsLine } from './remembered.tsx'
import { TimerIn } from './timers.tsx'
import { howItWent, toWhom, useCanPutIn, useSendOut } from './send-out.tsx'
import { useSaysHow, type Keep } from './shape-context.ts'
import { Own, SignIt } from './signer.tsx'
import type { Signed } from './signing.tsx'
import { Voiced } from './voiced.tsx'
import { Go } from './where.tsx'
import { wordsIn, YourWords, type Doubt } from './your-words.tsx'

/** With less signing left today than this, it's kept for them to sign with. */
const ENOUGH_TO_LOOK_AGAIN = 600

type Props = { note: Change; /** They said "as a voice message". */ asVoice?: boolean; /** What else it could have said, to pick from again. */ others?: (now: Change, got: Answers) => void; /** Typed, and not signed. */ typed: boolean; /** They said "send", and this came of it. */ gave?: Gave; making: Promise<Made>; signed?: Signed | undefined; person: Person | undefined; /** There was a picture, and it was about that. */ hadPicture: boolean; enter: () => void; keep: Keep; /** What they signed was taken for "send", and may have been a sentence of its own. */ said?: { words: string; signed: Signed }; /** It was about the card in front of them, and that gets these words now. */ changeCard?: (to: string) => Promise<void>; /** Something waited for a yes, and these few words may have been it. */ meantSend?: (() => void) | undefined; done: () => void }

export function Kept(props: Props) {
  const { note, typed, making, signed, person, hadPicture, enter, keep, done } = props
  const [made, setMade] = useState<Made>()
  const tellsLine = useTellsLine(), settled = useEffectEvent((what: Made) => { setMade(what); if (what.learned) tellsLine(what.learned) })
  useEffect(() => { void making.then(settled) }, [making])

  // Signed in meanwhile, and there's nothing to say about it any more.
  const { data: me } = useMe(), isGuest = Boolean(person?.guest && me?.person?.guest), left = isGuest ? FREE_BEFORE_SIGN_IN - person!.worked : 0
  const [asks, setAsks] = useState(() => Boolean(signed) && asksHand())
  const is = made?.written?.is, isAbout = made && isAboutPicture(made, hadPicture), toSignIn = <button type="button" className="link" onClick={enter}>Sign in</button>
  const after = (
    <>
      {made && asks && <WhichHand done={() => setAsks(false)} />}
      {isGuest && made && !asks && (isAbout ? left <= 1 : left > 0) && (
        <div className="reply after">
          <p className="fine">{left === 1 ? (isAbout ? 'One more, and then sign in to go on.' : 'One more, and then sign in to keep them.') : <>{toSignIn} {isAbout ? 'to go on.' : 'to keep it on every device.'}</>}</p>
        </div>
      )}
    </>
  )
  if (made?.job) return <JobIn id={made.job} done={done}>{after}</JobIn>
  return (
    <>
      {!made && <Reply small={typed ? 'Kept' : 'Writing it'} done={done}><span className="fixes still">{note.words}</span></Reply>}
      {made && (made.told ? <Told told={made.told} words={note.words} gone={made.gone} done={done} /> : made.note.kind === 'timer' ? <Started timer={made.note} signed={note.words} gone={made.gone} done={done} /> : made.note.kind === 'phrase' ? <KeptPhrase made={made} signed={note.words} done={done} /> : made.notBegun ? <NotBegun why={made.why!} as={made.notBegun} note={note} typed={typed} keep={keep} done={done} /> : made.ofCard ? <OfCard made={made} note={note} changeCard={props.changeCard} done={done} /> : isAbout ? <Seen made={made} asked={note.words} keep={keep} done={done} /> : is === 'saved' ? <Saved made={made} note={note} done={done} /> : is === 'save' || is === 'teach' ? <Learned made={made} signed={note.words} done={done} /> : <Words {...props} made={made} />)}
      {after}
    </>
  )
}

/* ---------- your words, and everything that can still be different about them ---------- */

/** Read once more already. Their signing time isn't spent twice on one film. */
const lookedAt = new WeakSet<Signed>()

function Words({ note, typed, gave, signed, said, keep, meantSend, done, made, asVoice = false, others: showOthers }: Props & { made: Made }) {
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
  const { written, why, was, gone } = now, { words } = now.note, { language, english, offered } = now.note.body as Body<'note'>
  /** What can be put right: a sign was misread into English, so it's fixed there, also when it went out in Spanish. */
  const mine = english ?? words, isAsSigned = !offered && !language && withoutEnd(words) === withoutEnd(first)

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
  const body = now.note.body as Body<'note'>, draft = isDraft(now.note), out = useSendOut(now.note, (next) => put(next, written && { written }), gave), canPutIn = useCanPutIn()
  /** What nobody told Kakite. With that open it doesn't go anywhere. */
  const gaps = draft && !busy ? gapsIn({ words: mine }) : [], isOpen = gaps.length > 0, fill = (to: string) => (language ? change(to, false) : put(withWords(now.note, to, first), { ...(written && { written: { ...written, words: to } }), was: now.note }))
  const [isVoice, setIsVoice] = useState(asVoice), showsVoice = isVoice && draft && !isOpen && !busy, before = showOthers && draft && othersOf(now.note)
  useSaysHow(draft && !isOpen && !showsVoice)
  const lookAgain = async (film: Signed) => {
    setSecond('looking')
    try {
      const other = await film.lookAgain(), isSame = !other || wordsIn(other).join(' ') === wordsIn(first).join(' ')
      if (!isSame) setDoubt({ words: compareReadings(first, other).onlyInFirst, other })
      setSecond(isSame ? 'same' : 'done')
    } catch (error) { setSecond(undefined); tell({ words: asFault(error).says }) }
  }
  const settle = (isOther: boolean) => { const other = doubt?.other; setDoubt(undefined); if (isOther && other) void anew(other) }

  // A misread name or time in a letter hurts most, and a "not" that was lost leaves no trace in it. So it's read once more by itself, while they look at it.
  const begin = useEffectEvent(() => {
    if (!signed || !draft || lookedAt.has(signed)) return
    lookedAt.add(signed)
    void askLeft(client).then(({ left }) => { if (left > ENOUGH_TO_LOOK_AGAIN) void lookAgain(signed) }, () => {})
  })
  useEffect(() => begin(), [])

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
  const canSound = !busy && !isAsSigned && !isOpen && !offered && (written?.is === 'write' || written?.is === 'change') && written.tone
  return (
    <YourWords small={headline(busy, written, isAsSigned, body, gone !== undefined)} done={done} words={mine} over={language ? { words, language } : undefined} still={busy} look={isAsSigned ? [] : (written?.look ?? [])} doubt={busy ? undefined : doubt} change={change} lookAgain={signed && !second ? () => void lookAgain(signed) : undefined} settle={settle}>
      {why && !busy && <p className="fine"><Own>{FAULTS[why].says}</Own></p>}
      {second === 'looking' && <p className="fine">{draft ? 'I’m reading your signs once more, to be sure.' : 'I’m looking again.'} About half a minute.</p>}
      {second === 'same' && !busy && <p className="fine">I looked again, and it says the same.</p>}
      {written?.is === 'back' && !busy && <p className="fine">There’s nothing before this one.</p>}
      {language && !busy && <Unchecked key={language} language={language} />}
      {written && written.left.length > 0 && !isAsSigned && <p className="fine">I left out: {written.left.map(asWritten).join(', ')}.</p>}
      {canSound && <Choice className="choice" name="How it sounds" of={TONES} now={canSound} change={sound} />}
      {!busy && out.asks && <><p className="fine">{out.asks.says}</p><div className="gap"><button type="button" className="dark white" onClick={out.asks.yes}>Yes</button><button type="button" className="dark" onClick={out.notYet}>Not yet</button></div></>}
      {isOpen && <AsksGap inShape words={mine} gaps={gaps} put={fill} />}
      {showsVoice && !out.asks && <Voiced note={now.note} out={out} words={() => { setIsVoice(false); if (cannotSay(now.note)) void out.send() }} />}
      {!busy && !showsVoice && out.is === 'press' && <p className="fine">Press Send, and pick the app. That needs your finger.</p>}
      {!busy && out.is === 'not in' && <p className="fine">It didn’t go in. It’s still here.</p>}
      {!busy && body.went && <p className="fine">{howItWent(body.went)}.{body.went.how === 'given' && ' Press Send in that app.'}</p>}
      {!busy && !out.asks && !showsVoice && (
        <div className="gap">
          {meantSend && now.note.id === note.id && isAsSigned && <button type="button" className="dark white" onClick={meantSend}>I meant “send”</button>}
          {canPutIn && !body.went && !isOpen && <button type="button" className={draft ? 'dark white' : 'dark'} onClick={() => void out.putIn()}>Put it in the box</button>}
          {draft && !isOpen && <button type="button" className={canPutIn && out.is !== 'press' ? 'dark' : 'dark white'} data-lit={out.is === 'press' ? '' : undefined} onClick={() => void out.send()}><Send size={16} aria-hidden />{hasShare() ? 'Send' : 'Email it'}</button>}
          {body.went && body.to !== undefined && <button type="button" className="dark" onClick={() => put(asDraft(now.note), written && { written })}>It still waits</button>}
          {!isOpen && <Copy className={draft || body.went || meantSend ? 'dark' : 'dark white'} words={words} {...(draft && { did: () => out.went('copied') })} />}
          <SignIt words={mine} mine={{ id: `${now.note.id} ${words}`, to: draft ? body.to : undefined, sends: draft && !isOpen }} />
          {draft && !isOpen && <button type="button" className="dark" onClick={() => setIsVoice(true)}>As a voice message</button>}
          {before && <button type="button" className="dark" onClick={() => showOthers(now.note, before)}>The other answers</button>}
          {!draft && !body.went && !meantSend && hasShare() && <button type="button" className="dark" onClick={() => void out.send()}>Send</button>}
          {others.map((one) => <button key={one} type="button" className="dark" onClick={() => into(one)}>In {languageName(one)}</button>)}
          {!isAsSigned && !offered && !language && !was && <button type="button" className="dark" onClick={() => put(bringBack(now.note, first), written && { written })}>My own words</button>}
          {was && !isAsSigned && <button type="button" className="dark" onClick={() => put(nextOf(now.note, { words: was.words, body: was.body }))}>The one before</button>}
          {gone && <button type="button" className="dark" onClick={keepSigned}>Keep “{shortly(note.words)}”</button>}
          {said && <button type="button" className="dark" onClick={() => void keep(said.words, { signed: said.signed, wants: 'words' })}>Keep “{shortly(said.words)}”</button>}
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

/* ---------- they asked for something to be done ---------- */

export function Started({ timer, signed, gone, done }: { timer: Change; signed: string; gone: Change | undefined; done: () => void }) {
  const save = useSave(), tell = useNote()
  const undo = () => { for (const change of [nextOf(timer, { gone: true }), ...(gone ? [bringBack(gone, signed)] : [])]) void save(change).catch((error) => tell({ words: asFault(error).says })); done() }
  return <Reply small={timer.words ? asWritten(timer.words) : 'Your timer'} done={done} more={<div className="gap"><button type="button" className="dark white" onClick={done}>Good</button><button type="button" className="dark" onClick={undo}>Not a timer</button></div>}><TimerIn id={timer.id} /></Reply>
}

/** Something to say when they're out. */
export function KeptPhrase({ made: { note, was, gone }, signed, done }: { made: Pick<Made, 'note' | 'was' | 'gone'>; signed: string; done: () => void }) {
  const save = useSave(), tell = useNote()
  const undo = () => { for (const change of [nextOf(note, { gone: true }), ...(gone ? [bringBack(gone, signed)] : [])]) void save(change).catch((error) => tell({ words: asFault(error).says })); done() }
  return <Reply small={was ? 'You have this one already' : 'Ready for when you’re out'} done={done} more={<div className="gap"><button type="button" className="dark white" onClick={done}>Good</button><Go className="dark" to={['talk', 'phrases']} onClick={done}>All your phrases</Go>{!was && <button type="button" className="dark" onClick={undo}>Undo</button>}</div>}><span className="fixes">{note.words}</span></Reply>
}

/** It couldn't be begun. Their words are kept, so nothing has to be signed twice. */
function NotBegun({ why, as, note, typed, keep, done }: Pick<Props, 'note' | 'typed' | 'keep' | 'done'> & { why: NonNullable<Made['why']>; as: string }) {
  const save = useSave(), again = () => { void save(nextOf(note, { gone: true, words: '' })).catch(() => {}); void keep(note.words, { typed, as }) }
  return <Reply small={note.words} done={done} more={<><p className="fine">I kept your words.</p>{FAULTS[why].again && <div className="gap"><button type="button" className="dark white" onClick={again}>Try again</button></div>}</>}><Own>{FAULTS[why].says}</Own></Reply>
}

/* ---------- they told Kakite something about themselves ---------- */

const InQuotes = ({ children }: { children: ReactNode }) => <b className="named">“{children}”</b>

/** It was about something else, so it isn't a note. Now it is after all. */
function useKeepSigned({ gone }: Made, note: Change, done: () => void) {
  const save = useSave(), tell = useNote()
  return () => { if (gone) void save(bringBack(gone, note.words)).then(() => tell({ words: 'Kept' }), (error) => tell({ words: asFault(error).says })); done() }
}

/** "Shorter", with a card in front of them. That can go back too. */
function OfCard({ made, note, changeCard, done }: Pick<Props, 'note' | 'changeCard' | 'done'> & { made: Made }) {
  const { says, was } = made.ofCard!, keepSigned = useKeepSigned(made, note, done)
  return (
    <Reply done={done} more={<div className="gap">
      {was !== undefined && changeCard && <button type="button" className="dark" onClick={() => void changeCard(was)}>The one before</button>}
      <button type="button" className="dark" onClick={keepSigned}>Keep “{shortly(note.words)}”</button>
    </div>}>{says}</Reply>
  )
}

function Saved({ made, note, done }: { made: Made; note: Change; done: () => void }) {
  const { written, gone } = made, [picked, setPicked] = useState<{ name: string; words: string }>(), keepSigned = useKeepSigned(made, note, done)
  const { words, which, name = '' } = written!, text = which ? picked : { name, words }
  // Signing only its name can't have meant anything else.
  const keep = gone && bareName(name) !== bareName(note.words) && <button type="button" className="dark" onClick={keepSigned}>Keep “{shortly(note.words)}”</button>
  if (!text) return <Reply done={done} more={<div className="gap">{which?.map((one, i) => <button key={i} type="button" className="dark" onClick={() => setPicked(one)}>{nameOf(one, which)}</button>)}{keep}</div>}><Own>Which one?</Own></Reply>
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

function headline(busy: boolean, written: Written | undefined, isAsSigned: boolean, body: Body<'note'>, isBefore: boolean) {
  if (busy) return 'Writing it'
  const { language } = body, to = toWhom(body)
  if (to) return `${to}${language ? `, in ${languageName(language)}` : ''}${body.went ? '' : '. Not sent yet'}`
  const inIt = language ? ` in ${languageName(language)}` : ''
  if (written?.is === 'last' || (written?.is === 'back' && isBefore)) return 'Your last one'
  if (written && !isAsSigned && written.name) return written.name
  if (written?.is === 'write' && !isAsSigned) return `I wrote this for you${inIt}`
  if (written?.is === 'change') return `Changed${inIt}`
  return `Kept${inIt}`
}
