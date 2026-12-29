// What happens over the screen: the key, your words, and where they end up.
import { asFault, FAULTS, type Fault, type FaultCode } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { baseOf, isChecked, languageName } from '@kakite/core/languages'
import { bareName, newNote, nextOf } from '@kakite/core/things'
import { inList, type Mark, type Unseen } from '@kakite/core/seeing'
import type { ToWrite, Written } from '@kakite/core/writing'
import { asksHand, cameraNow, setCamera } from '@kakite/ui/signing'
import { nameOf, shortly } from '@kakite/ui/frame/kept'
import { theLast } from '@kakite/ui/last'
import { whenLeft, whileHere } from '@kakite/ui/me'
import { Started } from '@kakite/ui/frame/kept'
import { useFront } from '@kakite/ui/frame/front'
import type { InFront } from '@kakite/ui/shape'
import type { Signed } from '@kakite/ui/frame/signing'
import { asWent, bringBack, goBack, hasFirst, isDraft, make, type Made } from '@kakite/ui/making'
import { asPicture } from '@kakite/ui/parts/drawn'
import { useKind, useSave } from '@kakite/ui/things'
import { toldOnce } from '@kakite/ui/told'
import { useQueryClient } from '@tanstack/react-query'
import { createElement, useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import type { Cursor, Goes, Selected, Tells, Top, Where } from '../../contract.ts'
import { mac } from '../bridge.ts'
import type { Act, Answer, Line, Now, Says } from './now.ts'

const LAPTOP: Top = { width: 184, height: 30 }
/** They press the number, and it's as if they had signed this. */
const THE_ONE = ['The first one.', 'The second one.', 'The third one.', 'The fourth one.', 'The fifth one.']

/** Beside two buttons there's only room for this much. */
const IN_SHORT: Partial<Record<FaultCode, string>> = { 'no-internet': 'No internet', 'your-day-used': 'That’s all for today', stopped: 'Not right now' }

/** Signing hears these two by itself, in the window too. */
const press = (key: 'Enter' | 'Escape') => document.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))

const withItsWords = ({ piece: _, ...mark }: Mark, words: string | undefined): Mark => ({ ...mark, ...(words && { words }) })
/** They're gone, or it isn't about that any more. */
const CLOSED: Unseen = { unseen: 'closed' }
/** What I drew, with `isAsked` when they wanted the drawing itself: then it stays when I go. Or their own line round something, which says what "this" is. */
type OnGlass = { is: 'drawing'; /** With the words they're on, because the numbers of the pieces are only good for one look. */ marks: Mark[]; isAsked: boolean } | { is: 'pen' } | { is: 'round' } | undefined

/** What went in is in another language, so it's said in English too. Once for each language: nobody has checked it. */
const inEnglish = ({ language, english }: Pick<Written, 'language' | 'english'>) =>
  [language && !isChecked(language) && toldOnce(`unchecked:${baseOf(language)}`) ? `Nobody who reads ${languageName(language)} has checked mine yet.` : '', english ? `It says: ${english}` : ''].filter(Boolean).join(' ')

export function useOver() {
  const client = useQueryClient(), save = useSave(), { things } = useKind('note')
  const [now, setNow] = useState<Now>({ is: 'away' })
  const [top, setTop] = useState(LAPTOP)
  /** Goes up with everything new on the shape. An answer that comes late looks here first. */
  const round = useRef(0), [turn, setTurn] = useState(0)
  /** Where they are, by name. It says something about who the words are for. */
  const app = useRef(''), cursor = useRef<Cursor>('unknown')
  /** What's over their screen: one thing at a time. Buttons that were made before it changed still have to see it as it is now. */
  const glass = useRef<OnGlass>(undefined), [onGlass, showGlass] = useState<OnGlass>()
  const setGlass = (next: OnGlass) => { glass.current = next; showGlass(next) }
  const clearGlass = () => { if (glass.current) void mac.ask('wipe'); setGlass(undefined) }
  /** What "this" is: the words they selected. Until it's done with, or they go. */
  const [about, setAbout] = useState<Selected>()
  /** It stays selected in the app after it was dealt with. Then it isn't what "shorter" is about any more. */
  const dealtWith = useRef<string>(undefined)
  /** The last question about it, and what I said. */
  const answered = useRef<ToWrite['answered']>(undefined)
  const pointAt = (selected: Selected | undefined) => {
    if (!selected || selected.words === dealtWith.current) return
    if (selected.words !== about?.words) answered.current = undefined
    dealtWith.current = undefined
    setAbout(selected)
  }
  const doneWith = () => { dealtWith.current = about?.words ?? dealtWith.current; answered.current = undefined; setAbout(undefined) }
  const show = (next: Now) => { round.current += 1; setNow(next); if (next.is === 'signing') setTurn(round.current); return round.current }

  /** `leaves` what's drawn, because nobody closed it: the shape just went. */
  const away = (leaves = false) => {
    dealtWith.current = answered.current = undefined
    setAbout(undefined)
    if (glass.current?.is !== 'drawing' || !(glass.current.isAsked || leaves)) clearGlass()
    show({ is: 'away' })
  }
  /** Who types never said yes to the camera, and isn't asked again after every line. */
  const next = () => { if (cameraNow().yes) show({ is: 'signing', stays: true }); else away() }
  const line = (says: string, more: Partial<Line> = {}) => { show({ is: 'line', says, next, ...more }) }
  /** What there is to say once it's done. The camera is there already, because "no, kinder" can come at once. */
  const meanwhile = (says: string, more: Partial<Line> = {}) => { if (cameraNow().yes) show({ is: 'signing', stays: true, under: { is: 'line', says, next, ...more } }); else line(says, more) }
  /** The camera is there already, under what it says. */
  const hang = (what: ReactNode) => { if (!what) return next(); show(cameraNow().yes ? { is: 'signing', stays: true, under: { is: 'says', what } } : { is: 'says', what }) }
  /** What hangs there stays, with this under it, or with nothing. A card that counts down can't go out of sight: "Take it back" is on it. */
  const hung = useRef<Says>(undefined)
  useEffect(() => { hung.current = now.is === 'says' ? now : 'under' in now && now.under?.is === 'says' ? now.under : undefined }, [now])
  const aside = (more: ReactNode) => { const its = hung.current; if (!its) return hang(more); const what: Says = { is: 'says', what: its.what, more }; show(cameraNow().yes ? { is: 'signing', stays: true, under: what } : what) }
  /** The card or the job that hangs there, or a page of ours they went on to from there. */
  const front = useRef<InFront>(undefined), inFront = useCallback((what: InFront) => { front.current = what; return () => { if (front.current === what) front.current = undefined } }, [])
  const toFront = useFront({ front, at: 'over', say: hang, aside, keep: (words, how = {}) => take(words, how) }), { theJob } = toFront
  /** Those that were asked for in here. They go on beside the resting shape. */
  const [begun, setBegun] = useState<string[]>([])
  const password = () => line('I don’t write or read passwords', { mark: 'lock', next: away })
  const open = (path: string) => { void mac.ask('open', path); away() }
  const signIn = (says: string) => () => line(says, { acts: [{ says: 'Sign in', does: () => open('/you/account') }], stays: 'long' })

  /* ---------- your words, into the box ---------- */

  const letMe = async (words: string, goOn?: () => void) => { const asks = await mac.ask('letMe'); show({ is: 'letMe', words, asks, ...(goOn && { goOn }) }) }

  /** `old` is what they take the place of. `after` is what there still is to say about them, once they're in. */
  const lastIn = useRef<{ words: string; at: number }>(undefined)
  const put = async (words: string, { goes = 'there', old, of, after }: { goes?: Goes; old?: string | undefined; of?: Made | undefined; after?: (() => void) | undefined } = {}) => {
    const mine = round.current, isHere = whileHere(), isInstead = goes === 'selected' || goes === 'ours' || goes === 'these'
    const landed = await mac.ask('put', words, goes, old).catch(async () => { await mac.ask('copy', words); return 'notTaken' as const })
    // Whoever is here by now may be somebody else.
    const letter = of && isDraft(of.note) ? of : undefined, went = () => { if (letter && isHere()) { letter.note = asWent(letter.note, 'typed'); void save(letter.note).catch(() => {}) } }
    if (isHere() && (landed === 'in' || landed === 'unseen')) lastIn.current = { words, at: Date.now() }
    if (landed === 'in') went()
    if (mine !== round.current) return
    if (landed === 'in') { doneWith(); return (after ?? next)() }
    if (landed === 'password') return password()
    if (landed === 'nowhere' || landed === 'elsewhere') return void show({ is: 'waits', words, why: isInstead ? 'changed' : landed, old, of, after })
    if (landed === 'notAllowed') return line('Copied. I may not type here yet', { acts: [{ says: 'Let me', does: () => void letMe(words) }], stays: 'long', next: away })
    if (landed === 'unseen') return line('I can’t see if it went in', { acts: [...(letter ? [{ says: 'It’s there', does: () => { went(); line('Good', { mark: 'done' }) } }] : []), { says: 'Copy it', does: () => { void mac.ask('copy', words); line('Copied', { mark: 'done' }) } }], stays: 'long' })
    line('It didn’t go in. Press ⌘ and V', { stays: 'long' })
  }

  /** A saved text isn't a note, and can still be the last thing that went in. */
  const theirLast = (note: { words: string; madeAt: string } | undefined) => (lastIn.current && (!note || lastIn.current.at >= Date.parse(note.madeAt)) ? lastIn.current.words : note?.words)
  const again = async () => {
    const last = theirLast(things.find(({ words }) => words))
    if (last) await put(last); else line('There’s nothing to type again yet')
  }

  /** One thing at the most. The rest is in the Library. */
  function leftToSay({ written, why }: Made, kept: Person | Fault | undefined, signed: boolean) {
    if (kept instanceof Error) { if (kept.code === 'sign-in-first') return signIn('Sign in to keep going') } else if (kept?.guest && kept.worked === FREE_BEFORE_SIGN_IN) return signIn('Sign in, and I’ll keep them for you')
    if (why) return () => line(`That’s just as you ${signed ? 'signed' : 'typed'} it`)
    const { look: [look] = [], left = [], language, tried } = written ?? {}, says = look ? `Is “${look}” right?` : left.length ? `I left out: ${left.join(', ')}` : ''
    if (tried) return () => orders()
    if (says || language) return () => { const all = [says, written && inEnglish(written)].filter(Boolean).join(' '); if (all) meanwhile(all, { stays: 'long' }); else next() }
    if (signed && asksHand()) return () => line('Do you sign with your left hand?', { acts: (['left', 'right'] as const).map((hand) => ({ says: hand === 'left' ? 'Yes' : 'No', does: () => { setCamera({ hand, asked: true }); next() } })), stays: 'long', next: () => { setCamera({ asked: true }); next() } })
    return undefined
  }

  /** It was meant as words after all. `kept` is a note of it that's there already, so it isn't in the Library twice. */
  const writeInstead = (signed: string, kept?: Made['note']) => ({ says: `Write “${shortly(signed)}”`, does: () => { dropped(kept); void take(signed, { wants: 'words' }) }, aside: true })
  const dropped = (kept?: Made['note']) => { if (kept) void save(nextOf(kept, { gone: true })).catch(() => {}) }

  /** They asked for something about the words they selected, and I couldn't. "Shorter" isn't what should be there then, so nothing goes in. */
  function couldNot(why: FaultCode, { note }: Made, signed: string, tryAgain: () => void) {
    if (why === 'sign-in-first' || why === 'who-is-this') return signIn('Sign in to keep going')()
    const isWorthIt = FAULTS[why].again || why === 'not-written'
    line(IN_SHORT[why] ?? 'That didn’t work', { acts: [...(isWorthIt ? [{ says: 'Try again', does: () => { dropped(note); tryAgain() } }] : []), writeInstead(signed, note)], stays: 'long' })
  }

  /** They told Kakite a text or a way of writing to keep. */
  function learned({ note, was, written, gone }: Made, signed: string) {
    const name = written?.name ?? ''
    if (note.kind === 'note') return line(`Sign what to save, and then “save that as ${name}”`, { stays: 'long' })
    const undo = () => {
      for (const change of [was ? nextOf(note, { words: was.words }) : nextOf(note, { gone: true }), ...(gone ? [bringBack(gone, signed)] : [])]) void save(change).catch(() => {})
      meanwhile('Undone', { acts: [writeInstead(signed)], stays: 'long' })
    }
    meanwhile(`${was ? 'Changed' : 'Saved'}. Sign “${name}” to use it`, { mark: 'done', acts: [{ says: 'Good', does: next }, { says: 'Undo', does: undo }], stays: 'long' })
  }

  /* ---------- their screen ---------- */

  /** Somebody else wrote what's there. Only they give me orders. */
  const orders = () => line('Something there gave me orders. I only listen to you', { mark: 'lock', stays: 'long' })
  async function keepIt() {
    const mine = show({ is: 'writing', words: 'Keep it' }), seen = await mac.ask('pictureWithMarks')
    if (mine !== round.current) return
    if ('why' in seen) return line(seen.why === 'closed' ? 'I didn’t keep it' : 'That was another window', { acts: [{ says: 'Try again', does: () => void keepIt() }], stays: 'long' })
    await mac.ask('saveDrawing', await (await asPicture(seen)).arrayBuffer())
    if (mine === round.current) line('It’s in your Pictures', { mark: 'done', acts: [{ says: 'Show me', does: () => { void mac.ask('showDrawing'); next() } }], stays: 'long' })
  }

  /** They meant something there, and I couldn't look. */
  function notSeen({ unseen, what = '' }: Unseen, words: string, typed: boolean) {
    const go = (sees: 'yes' | 'pick') => () => void take(words, { typed, sees }), write = writeInstead(words)
    // For this one question, or from now on. It's their bank, so that's two buttons, and the small one comes first.
    const anyway = (how: 'once' | 'always'): Act => ({ says: how === 'once' ? 'Just this once' : 'Always here', does: () => void mac.ask('lookAnyway', how).then(go('yes')), aside: how === 'always' })
    if (unseen === 'closed') return line('I didn’t look', { acts: [write], stays: 'long' })
    if (unseen === 'ask') return line(`Shall I look at ${app.current || 'this window'}?`, { acts: [{ says: 'Look', does: go('yes') }, write], stays: 'long' })
    if (unseen === 'notAllowed') return line('I can’t see your screen yet', { acts: [{ says: 'Let me', does: () => void letMe('', go('yes')) }, { says: 'Show me once', does: go('pick'), aside: true }, write], stays: 'long' })
    if (unseen === 'never') return line('You told me never to look', { acts: [{ says: 'Change that', does: () => open('/you/sees') }, write], stays: 'long' })
    if (unseen === 'leftOut') return line(`You told me never to look at ${what}`, { mark: 'lock', acts: [anyway('once'), anyway('always'), write], stays: 'long' })
    if (unseen === 'private') return line('I never look at banks or passwords', { mark: 'lock', acts: [anyway('once'), anyway('always'), write], stays: 'long' })
    if (unseen === 'privateWindow') return line('I never look in private windows', { mark: 'lock', acts: [anyway('once'), { says: 'Change that', does: () => open('/you/sees'), aside: true }, write], stays: 'long' })
    line('I need a picture of it', { acts: [{ says: 'Show it to me', does: go('pick') }, write], stays: 'long' })
  }

  /* ---------- other words in the place of the old ones ---------- */

  /** They're in. How it was before is one press away. Without `asked` they went back themselves. `about`: what they had selected. */
  function changed(made: Made, asked?: string, about_?: Selected) {
    const { note, written } = made, { left = [], look: [look] = [] } = written ?? {}
    if (made.old === note.words) return meanwhile('It’s already like that', { acts: asked === undefined ? [] : [writeInstead(asked)], stays: 'long' })
    const acts: Act[] = [{ says: 'What changed', does: () => { show({ is: 'changes', made, asked: asked ?? '', about: about_ }) }, aside: true }]
    if (asked === undefined) acts.push({ says: 'The other one', does: () => void back(note), aside: true })
    else if (hasFirst(note)) acts.push({ says: 'The first one', does: () => void back(note, true), aside: true })
    // "Is this kind?" is easily taken for "make it kinder".
    else if (about_) acts.push({ says: 'Answer instead', does: () => answerInstead(made, asked, about_), aside: true })
    const says = look ? `Is “${shortly(look)}” right?` : left.length ? `I left out: ${left.join(', ')}` : written?.name || 'Changed', english = written && inEnglish(written)
    meanwhile(english ? `${says}${look ? '' : '.'} ${english}` : says, { ...(!look && { mark: 'done' }), acts, stays: 'long' })
  }
  /** They only asked. Their own words go back first. `gone` is there when it was a note of theirs that changed, and otherwise it was only made for this. */
  function answerInstead({ note, gone }: Made, asked: string, about_: Selected) {
    const made = goBack(note)
    if (made) void put(made.note.words, { goes: 'ours', old: made.old, after: () => { if (gone) void save(made.note).catch(() => {}); else dropped(made.note); void take(asked, { wants: 'answer', about: about_ }) } })
  }
  /** Another version of it, without asking anybody. */
  async function back(note: Made['note'], toTheFirst = false) {
    const made = goBack(note, toTheFirst)
    if (!made) return next()
    theLast.is(note.id)
    void save(made.note).catch(() => {})
    await put(made.note.words, { goes: 'ours', old: made.old, of: made, after: () => changed(made) })
  }
  /** Their own words again, however often they were changed since. What they signed can still be written, if that's what it was. */
  function mineBack({ note }: Made, asked: string) {
    const made = goBack(note, true)
    if (!made) return next()
    theLast.is(note.id)
    void save(made.note).catch(() => {})
    void put(made.note.words, { goes: 'ours', old: made.old, after: () => meanwhile('Yours is back', { mark: 'done', acts: [writeInstead(asked)], stays: 'long' }) })
  }

  /** It's kept first, like everywhere. Then it's written out, and goes into the box. */
  const take = async (words: string, { typed = false, signed, wants, about: this_ = about, sees }: { typed?: boolean; signed?: Signed | undefined; wants?: ToWrite['wants'] | undefined; about?: Selected | undefined; /** They said I may look, or they show it to me. */ sees?: 'yes' | 'pick' } = {}) => {
    toFront.notYet()
    // "Send" is for the card that hangs there, and "stop" for the job.
    if (!wants && !sees && toFront.toWhatWaits(words, signed, aside)) return
    const job = toFront.forJob(signed), mine = show({ is: 'writing', words }), note = newNote(words), isRound = glass.current?.is === 'round'
    // They never drew round anything, or it wasn't about that.
    if (glass.current?.is === 'pen' || (wants === 'words' && isRound)) clearGlass()
    const there = glass.current?.is === 'drawing' ? glass.current : undefined
    const saving = save(note), kept = saving.catch(asFault)
    const selected = this_ && wants !== 'words' ? { words: this_.words, canChange: this_.canChange } : undefined
    let hasSeen = false, hasTried = false
    const look = async (how: 'words' | 'picture') => {
      hasTried = true
      // By now they may be in another app, with another question. This one isn't about that.
      if (mine !== round.current) return CLOSED
      const seen = await mac.ask('look', sees === 'pick' ? sees : how === 'words' && sees ? sees : how).catch((): Unseen => ({ unseen: 'nothing' }))
      if (mine !== round.current) return CLOSED
      if ('unseen' in seen) return seen
      hasSeen = true
      setNow({ is: 'writing', words, looksAt: app.current })
      return seen
    }
    const made = await make({
      client, save, note, signed: words, first: saving, isWanted: () => mine === round.current, begin: job.begin, hasLast: Boolean(lastIn.current), ...(wants !== 'words' && { look }), isAboutScreen: isRound || sees !== undefined,
      how: {
        ...(typed && { tidy: 'nothing' as const }), ...(app.current && { app: app.current }), ...(selected && { selected }), ...(answered.current && { answered: answered.current }), ...(wants && { wants }),
        ...(!wants && job.doing), ...(cursor.current === 'nowhere' && !selected && { isReading: true }), ...(there && { drawn: inList(there.marks) }),
      },
    })
    if (mine !== round.current) return
    const { written } = made, { is, which, name = '', marks = [], stays } = written ?? {}, final = made.note.words
    const onIt = (mark: Mark) => mark.words ?? (made.sees && 'pieces' in made.sees && mark.piece !== undefined ? made.sees.pieces[mark.piece]?.words : undefined)
    // It can have gone while I was looking.
    const drawnBefore = stays && glass.current?.is === 'drawing' ? glass.current : undefined
    // This also takes away the line round what it looked at.
    const { isDrawn, top: moved } = hasSeen ? await mac.ask('draw', marks, is === 'draw' ? 'line' : 'card', Boolean(drawnBefore)) : { isDrawn: false, top: undefined }
    if (moved) setTop(moved)
    if (hasSeen) setGlass(isDrawn ? { is: 'drawing', marks: [...(drawnBefore?.marks ?? []), ...marks.map((mark) => withItsWords(mark, onIt(mark)))], isAsked: is === 'draw' || Boolean(drawnBefore?.isAsked) } : undefined)
    if (mine !== round.current) return
    if (made.job) { doneWith(); setBegun((all) => [...all, made.job!]); toFront.putJob(made.job); return toFront.showJob(made.job) }
    if (made.note.kind === 'timer') return hang(createElement(Started, { timer: made.note, signed: words, gone: made.gone, done: next }))
    if (made.why && (selected || hasTried || made.notBegun)) return couldNot(made.why, made, words, () => void take(words, { typed, wants, about: this_, ...(sees && { sees }) }))
    if (made.unseen) return notSeen(made.unseen, words, typed)
    if (is === 'draw') {
      if (!isDrawn) return line('It moved while I was looking', { acts: [{ says: 'Try again', does: () => void take(words, { typed, sees: 'yes' }) }, writeInstead(words)], stays: 'long' })
      if (written!.words) answered.current = { asked: words, said: written!.words }
      const drew: Line = { is: 'line', says: written!.words, mark: 'done', acts: [{ says: 'Keep it', does: () => void keepIt() }, { says: 'Take it away', does: () => { clearGlass(); next() } }], stays: 'long', next: written!.tried ? orders : next }
      // "No, the other one" can come at once.
      return void show(cameraNow().yes && !written!.tried ? { is: 'signing', stays: true, under: drew } : drew)
    }
    if (is === 'clear') { clearGlass(); return line('Gone', { mark: 'done' }) }
    if (is === 'keep') return void keepIt()
    if (is === 'back') return line('There’s nothing before this one', { acts: [writeInstead(words, made.gone ? undefined : made.note)], stays: 'long' })
    if (is === 'save' || is === 'teach') return learned(made, words)
    if (is === 'answer' || is === 'which') {
      const acts: Act[] = is === 'which'
        ? marks.slice(0, THE_ONE.length).map((mark, i) => { const its = onIt(mark); return { says: its ? `${i + 1}. ${shortly(its)}` : String(i + 1), does: () => void take(THE_ONE[i]!, { sees: 'yes' }) } })
        : this_?.canChange && !made.sees ? [{ says: 'Change the words instead', does: () => void take(words, { typed, wants: 'change', about: this_ }) }]
        // A question they wanted to ask somebody else is easily taken for one to me.
        : made.sees && cursor.current === 'box' ? [writeInstead(words)] : []
      const answer: Answer = { is: 'answer', asked: words, made, of: this_?.words, acts }
      answered.current = { asked: words, said: written!.english ?? written!.words }
      return void show(cameraNow().yes ? { is: 'signing', stays: true, under: answer } : answer)
    }
    if (is === 'saved' && which) return line('Which one?', { acts: which.map((one) => ({ says: nameOf(one, which), does: () => void put(one.words) })), stays: 'long' })
    // Taken for one of these two, it may still have been words.
    if (is === 'saved') return put(written!.words, bareName(name) === bareName(words) ? {} : { after: () => meanwhile(name, { mark: 'done', acts: [writeInstead(words)] }) })
    if (is === 'last') return put(theirLast(made.note.id === note.id ? undefined : made.note) ?? final, { after: () => meanwhile('Your last one', { mark: 'done', acts: [writeInstead(words)] }) })
    if (is === 'change') {
      // With something selected they can still have meant the last one: "go back to the first one".
      const { old } = made, after = () => changed(made, words, old !== undefined && old.trim() === selected?.words ? this_ : undefined)
      if (!selected || old?.trim() !== selected.words) return put(final, { goes: 'ours', old, of: made, after })
      if (!selected.canChange) return void show({ is: 'waits', words: final, why: this_?.isCut ? 'tooLong' : 'readOnly' })
      if (this_?.hasLink) return void show({ is: 'waits', words: final, why: 'link', old, of: made, after })
      return put(final, { goes: 'selected', old, of: made, after })
    }
    // Something there tried to give me orders. What I wrote after reading that goes in when they say so.
    const who = await kept
    if (mine !== round.current) return
    if (written?.tried) return void show({ is: 'waits', words: final, why: 'orders', of: made, after: leftToSay({ ...made, written: { ...written, tried: '' } }, who, !typed) })
    await put(final, { of: made, after: leftToSay(made, who, !typed) })
  }
  /** What was waiting goes in: where they say, or in the place of the old words. */
  const putWaiting = () => { if (now.is === 'waits') void put(now.words, { goes: now.why === 'link' ? 'selected' : now.why === 'changed' ? 'these' : 'here', old: now.old, of: now.of, after: now.after }) }

  /* ---------- the key, and everything else the Mac says ---------- */

  const seen = ({ cursor: at, app: name, selected }: Where) => { app.current = name; cursor.current = at; if (at === 'password') password(); else pointAt(selected); return at !== 'password' }
  /** A key press is a new question. What's selected then is what it's about, or else what it was about before, if Kakite never left. */
  const come = ({ top: from, ...where }: Tells['start'], what: () => void) => { setTop(from); dealtWith.current = undefined; if (seen(where)) what() }
  /** Their hands came up, or they're about to type. The words are for wherever they are now. */
  const here = async () => seen(await mac.ask('here'))
  /** The line to type in takes the keyboard, so where they were is looked at first. */
  const type = async (under?: Answer | Line | Says) => { if (await here()) show({ is: 'typing', under }) }

  const heard = useEffectEvent(<Name extends keyof Tells>(name: Name, what: Tells[Name]) => {
    if (name === 'start') return come(what as Tells['start'], () => {
      // A question or a card hangs there: it stays in sight, and what they sign may be for that.
      const under = now.is === 'says' ? now : now.is === 'signing' && now.under?.is === 'says' ? now.under : undefined
      show(under ? { is: 'signing', stays: true, under } : { is: 'signing', stays: false })
    })
    if (name === 'again') return come(what as Tells['again'], () => { show({ is: 'writing', words: 'The same thing here too' }); void again() })
    if (name === 'done') return void press('Enter')
    if (name === 'stop') {
      // The pencil goes first. What they were reading stays.
      if (glass.current?.is === 'pen' && now.is !== 'signing') return setGlass(undefined)
      // Something counts down there: Escape takes it back, and it stays.
      if (!press('Escape') || now.is === 'signing') return
      return away()
    }
    if (name === 'click') return void (now.is === 'waits' && (what as { cursor: Cursor }).cursor === 'box' && putWaiting())
    if (name === 'letMe') { setTop((what as Tells['letMe']).top); return void letMe('') }
    if (name === 'round') return setGlass({ is: 'round' })
    // "Keep it" makes no sense any more.
    if (name === 'wiped') {
      const wasAsked = glass.current?.is === 'drawing' && glass.current.isAsked
      setGlass(undefined)
      if (wasAsked && now.is === 'line') next()
      // The camera goes on: they may be signing already.
      if (wasAsked && now.is === 'signing' && now.under?.is === 'line') setNow({ ...now, under: undefined })
      return
    }
    if (now.is === 'letMe') { const { words, goOn } = now; if (goOn) return goOn(); line('Thank you. Go on', { mark: 'done', next: words ? () => show({ is: 'waits', words, why: 'nowhere' }) : away }) }
  })
  useEffect(() => {
    const names = ['start', 'done', 'stop', 'again', 'click', 'letMe', 'allowed', 'wiped', 'round'] as const
    const stops = names.map((name) => mac.hear(name, (what) => heard(name, what)))
    return () => stops.forEach((stop) => stop())
  }, [])

  const { is } = now
  useEffect(() => { void mac.ask('now', is === 'away' || is === 'signing' ? is : 'there') }, [is])
  /** A click says where they go. Selecting old words begins with a click too, so then only the button does it. */
  const waitsForClick = now.is === 'waits' && (now.why === 'nowhere' || now.why === 'elsewhere')
  useEffect(() => { if (!waitsForClick) return; void mac.ask('waitForClick', true); return () => void mac.ask('waitForClick', false) }, [waitsForClick])
  useEffect(() => { if (is !== 'letMe') return; return () => void mac.ask('stopAsking') }, [is])
  useEffect(() => { if (is !== 'typing') return; void mac.ask('typing', true); return () => void mac.ask('typing', false) }, [is])

  /** Signed out, maybe in Kakite's own window. What was theirs isn't the next person's to see, or to change. */
  const hasLeft = useEffectEvent(() => { void mac.ask('forget'); lastIn.current = undefined; clearGlass(); away() })
  useEffect(() => whenLeft(() => hasLeft()), [])

  const drawRound = () => { setGlass({ is: 'pen' }); void mac.ask('pen', true) }
  return { now, top, setTop, turn, about, notAbout: doneWith, onGlass: onGlass?.is, drawRound, clearGlass, away, next, putWaiting, take, back, mineBack, answerInstead, show, here: () => { toFront.holdOn(); void here() }, type: (under?: Answer | Line | Says) => void type(under), hang, inFront, toFront, theJob, begun, line, open }
}
