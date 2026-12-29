// What you signed or typed is kept at once, and then becomes the English you meant. The same in every place.
import { asFault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { couldBeSend, saidToCard } from '@kakite/core/cards'
import { newNote, nextOf } from '@kakite/core/things'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { thingsNow, useSave } from '../data/things.ts'
import { Reply } from '../parts/reply.tsx'
import { useEnter } from './enter.tsx'
import { giveOut } from '../data/give-out.ts'
import { asDeleted, asWent, isDraft, make, theDraft } from '../data/making.ts'
import { Kept, shortly } from './kept.tsx'
import { isAboutPicture, Seen } from './seen.tsx'
import type { Selecting } from './about.tsx'
import { useNote } from './note.tsx'
import type { InFront, Keep } from './shape-context.ts'
import type { Signed } from './signing.tsx'
import type { Showing } from './showing.tsx'

/** Long enough to see that it's done, before being asked who you are. */
const SEE_IT_FIRST_MS = 1_600
/** "Send the message" once came back as nine words about something else. */
const A_FEW_WORDS = 12
/** A yes that's read again later than this is only asked about. Nobody expects anything to go out by itself any more. */
const SURE_WITHIN_MS = 40_000

export function useKeep(say: (answer: ReactNode) => void, path: string, showing: Showing, about: Selecting, front: RefObject<InFront | undefined>) {
  const client = useQueryClient()
  const save = useSave()
  const enter = useEnter()
  const tell = useNote()
  /** Only the last one speaks, and only while they're still here. */
  const turn = useRef(0), here = useRef(path)
  /** Up to this one, they pressed Escape. Then what they told Kakite to do doesn't happen, and nothing is said about it. */
  const stopped = useRef(0), stop = () => { stopped.current = turn.current; shown.current = undefined; surely.current = 0 }
  const [isWriting, setIsWriting] = useState(false)
  /** The letter Kakite made and still shows, or showed until they pressed the hand to say something about it. */
  const shown = useRef<{ id: string; at: string }>(undefined)
  /** A signed yes that's being read again. They began to say something else: then nothing goes out by itself. */
  const surely = useRef(0), notYet = () => { surely.current = 0 }
  /** The last question about what they selected, so they can go on: "Easier, please." */
  const answered = useRef<{ at: string; of: string; asked: string; said: string }>(undefined)
  useEffect(() => { here.current = path }, [path])

  /** Taken for a yes or a no. It may still have been a sentence of its own, so that's one press away. */
  const orKeep = (says: string, words: string, signed: Signed | undefined) => <Reply done={() => say(null)} more={signed && <div className="gap"><button type="button" className="dark" onClick={() => void keep(words, { signed, wants: 'words' })}>Keep “{shortly(words)}”</button></div>}>{says}</Reply>

  /** With something in front of them that waits, these few words are about that and nothing else. A letter they just made is in front of them too. */
  const makeSure = async (words: string, signed: Signed, seen: string, show: (answer: ReactNode) => void) => {
    const mine = (surely.current = turn.current), close = () => { notYet(); say(null) }
    // Kept at once, like everything they sign. If they walk away now, or sign the next thing, it's still there. Only a clear yes or no takes it away.
    const note = newNote(words), saving = save(note).catch(() => {}), drop = () => { notYet(); void saving.then(() => save(asDeleted(note))).catch(() => {}) }
    const no = () => { drop(); say(orKeep('Nothing went out.', words, signed)) }, kept = () => { drop(); void keep(words, { signed, wants: 'words' }) }
    const yes = () => {
      drop()
      const says = front.current?.seen === seen ? front.current.said('send') : 'It changed meanwhile. Look at it once more.'
      say(says ? <Reply done={() => say(null)}>{says}</Reply> : null)
    }
    const ask = (isLooking: boolean) => show(
      <Reply small={words} done={close} more={<>{isLooking && <p className="fine">I’m making sure. About 15 seconds.</p>}<div className="gap"><button type="button" className="dark white" onClick={yes}>Send it</button><button type="button" className="dark" onClick={no}>No</button><button type="button" className="dark" onClick={kept}>Keep these words</button></div></>}>Did you sign “send”?</Reply>,
    )
    ask(true)
    const start = Date.now(), again = saidToCard(await signed.makeSure().catch(() => ''), true)
    if (surely.current !== mine || turn.current !== mine) return
    if (again === 'send' && Date.now() - start < SURE_WITHIN_MS && here.current === path && front.current?.seen === seen) return yes()
    if (again === 'back') return no()
    notYet()
    ask(false)
  }

  const toCard = async (words: string, signed: Signed | undefined, show: (answer: ReactNode) => void) => {
    const { seen, over = false } = front.current ?? {}
    if (signed && seen !== undefined && couldBeSend(words)) { void makeSure(words, signed, seen, show); return true }
    const exactly = saidToCard(words), what = exactly ?? (signed && !over ? saidToCard(words, true) : undefined), said = exactly ? undefined : signed, says = what && front.current?.said(what)
    if (!what) return false
    if (says !== undefined) { show(says && orKeep(says, words, said)); return true }
    const letter = shown.current?.at === path ? shown.current.id : undefined, draft = theDraft(await thingsNow(client).catch(() => []), letter)
    if (!draft || (!exactly && letter !== draft.id)) return false
    if (what === 'send') {
      const gave = await giveOut(draft.words), note = gave === 'given' ? asWent(draft, 'given') : draft
      if (note !== draft) void save(note).catch(() => {})
      show(<Kept key={`${draft.id} ${turn.current}`} note={note} typed gave={gave} making={Promise.resolve({ note })} person={undefined} hadPicture={false} enter={enter} keep={keep} {...(said && { said: { words, signed: said } })} done={() => say(null)} />)
    }
    if (what === 'back') show(orKeep('Nothing went out. It waits on Home.', words, said))
    if (what === 'drop') { const gone = asDeleted(draft); void save(gone).catch(() => {}); show(null); tell({ words: 'Deleted', undo: () => void save(nextOf(gone, { words: draft.words, body: draft.body, gone: false })).catch(() => {}) }) }
    return true
  }

  const keep: Keep = async (words, { signed, typed = false, wants } = {}) => {
    const mine = (turn.current += 1), isWanted = () => stopped.current < mine, show = (answer: ReactNode) => { if (turn.current === mine && isWanted() && here.current === path) say(answer) }
    // With a picture in front of them it's about that, until they put it away.
    const there = wants === 'words' ? undefined : showing.forQuestion(), selected = there || wants === 'words' ? undefined : about.now, before = answered.current
    if (!wants && !there && !selected && (await toCard(words, signed, show))) return
    // Something waited for a yes, and this could have been one that was read wrong.
    const couldBeYes = Boolean(signed) && words.trim().split(/\s+/).length <= A_FEW_WORDS && (front.current ? !front.current.over : shown.current?.at === path)
    const card = wants || there || selected ? undefined : front.current?.card
    setIsWriting(true)
    showing.stopWaiting()
    showing.setIsLooking(Boolean(there))
    show(<Reply small={there ? 'Looking at it' : typed ? 'Keeping it' : 'Writing it'}>{words}</Reply>)
    const note = newNote(words)
    // Both at once, so nobody waits twice. What you typed is yours to the letter: it's only written out when you ask for that.
    const saving = save(note), making = make({
      client, save, note, signed: note.words, how: { ...(typed && { tidy: 'nothing' as const }), ...(wants && { wants }), ...there?.how,
        ...(selected && { selected: { words: selected.words, canChange: false }, ...(before?.of === selected.words && before.at === about.here && { answered: { asked: before.asked, said: before.said } }) }),
      }, first: saving, isWanted, card,
      ...(wants !== 'words' && { look: async () => there?.sees ?? { unseen: 'picture' as const } }), isAboutScreen: Boolean(there),
    })
    const changeCard = async (to: string) => {
      const waits = front.current?.card
      if (waits) await waits.change(to).catch(() => {}); else tell({ words: 'That one isn’t waiting any more.' })
      say(null)
    }
    const meantSend = () => { void save(asDeleted(note)).catch(() => {}); void keep('Send', { typed: true }) }
    void making.then(({ note: got, written, unseen }) => {
      if (turn.current !== mine) return
      if (isDraft(got)) shown.current = { id: got.id, at: path }; else if (!couldBeYes) shown.current = undefined
      setIsWriting(false)
      showing.setIsLooking(false)
      if (!isWanted()) return
      if (selected && written?.is === 'answer') answered.current = { at: about.here, of: selected.words, asked: words, said: written.english ?? written.words }
      // It's dealt with. "Shorter" is about what I just made, then.
      else if (selected && written) about.drop()
      if (there && written) showing.land(words, there.sees, written)
      if (unseen) showing.waitFor(() => void keep(words, { signed, typed }))
    })
    const kept = (person?: Person) => show(<Kept key={note.id} note={note} typed={typed} making={making} signed={signed} person={person} hadPicture={Boolean(there)} enter={enter} keep={keep} changeCard={changeCard} meantSend={couldBeYes ? meantSend : undefined} done={() => { stop(); say(null) }} />)
    try {
      const person = await saving
      kept(person)
      // An answer is there to be read. It says itself that they sign in next, and the next question brings them there.
      if (person?.guest && person.worked === FREE_BEFORE_SIGN_IN) void making.then((made) => { if (turn.current === mine && !isAboutPicture(made, Boolean(there))) setTimeout(enter, SEE_IT_FIRST_MS) })
    } catch (error) {
      const fault = asFault(error)
      // A text they saved is on this device. That works without internet too.
      if (fault.code !== 'sign-in-first' && (await making).written?.is === 'saved') return kept()
      show(there && fault.code !== 'sign-in-first' ? <Seen made={{ note, why: fault.code }} asked={words} keep={keep} done={() => say(null)} /> : <Reply small={words}>{fault.says}</Reply>)
      if (fault.code === 'sign-in-first') enter()
    }
  }
  return { keep, stop, notYet, isWriting }
}
