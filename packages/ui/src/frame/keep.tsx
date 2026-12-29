// What you signed or typed is kept at once, and then becomes the English you meant. The same in every place.
import { asFault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { newNote, nextOf } from '@kakite/core/things'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { thingsNow, useSave } from '../data/things.ts'
import { Reply } from '../parts/reply.tsx'
import { useEnter } from './enter.tsx'
import { giveOut } from '../data/give-out.ts'
import { asDeleted, asWent, isDraft, make, theDraft } from '../data/making.ts'
import { saidAbout, useFront } from './front.tsx'
import { Kept } from './kept.tsx'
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

export function useKeep(say: (answer: ReactNode) => void, path: string, showing: Showing, about: Selecting, front: RefObject<InFront | undefined>) {
  const client = useQueryClient()
  const save = useSave()
  const enter = useEnter()
  const tell = useNote()
  /** Only the last one speaks, and only while they're still here. */
  const turn = useRef(0), here = useRef(path)
  /** Up to this one, they pressed Escape. Then what they told Kakite to do doesn't happen, and nothing is said about it. */
  const stopped = useRef(0), stop = () => { stopped.current = turn.current; shown.current = undefined; toFront.notYet() }
  const [isWriting, setIsWriting] = useState(false)
  /** The letter Kakite made and still shows, or showed until they pressed the hand to say something about it. */
  const shown = useRef<{ id: string; at: string }>(undefined)
  /** The last question about what they selected, so they can go on: "Easier, please." */
  const answered = useRef<{ at: string; of: string; asked: string; said: string }>(undefined)
  useEffect(() => { here.current = path }, [path])
  const toFront = useFront({ front, at: path, say, keep: (...with_) => keep(...with_) })
  /** The last letter is in front of them too, also when it's only a draft. */
  const toDraft = async (words: string, signed: Signed | undefined, show: (answer: ReactNode) => void) => {
    const { what, exactly } = saidAbout(words, signed, front.current?.over ?? false), said = exactly ? undefined : signed
    if (!what) return false
    const letter = shown.current?.at === path ? shown.current.id : undefined, draft = theDraft(await thingsNow(client).catch(() => []), letter)
    if (!draft || (!exactly && letter !== draft.id)) return false
    if (what === 'send') {
      const gave = await giveOut(draft.words), note = gave === 'given' ? asWent(draft, 'given') : draft
      if (note !== draft) void save(note).catch(() => {})
      show(<Kept key={`${draft.id} ${turn.current}`} note={note} typed gave={gave} making={Promise.resolve({ note })} person={undefined} hadPicture={false} enter={enter} keep={keep} {...(said && { said: { words, signed: said } })} done={() => say(null)} />)
    }
    if (what === 'back') show(toFront.orKeep('Nothing went out. It waits on Home.', words, said))
    if (what === 'drop') { const gone = asDeleted(draft); void save(gone).catch(() => {}); show(null); tell({ words: 'Deleted', undo: () => void save(nextOf(gone, { words: draft.words, body: draft.body, gone: false })).catch(() => {}) }) }
    return true
  }

  const keep: Keep = async (words, { signed, typed = false, wants } = {}) => {
    toFront.notYet()
    const mine = (turn.current += 1), isWanted = () => stopped.current < mine, show = (answer: ReactNode) => { if (turn.current === mine && isWanted() && here.current === path) say(answer) }
    // With a picture in front of them it's about that, until they put it away.
    const there = wants === 'words' ? undefined : showing.forQuestion(), selected = there || wants === 'words' ? undefined : about.now, before = answered.current
    if (!wants && !there && !selected && (toFront.toJob(words) || toFront.toCard(words, signed, show) || (await toDraft(words, signed, show)))) return
    // Something waited for a yes, and this could have been one that was read wrong.
    const couldBeYes = Boolean(signed) && words.trim().split(/\s+/).length <= A_FEW_WORDS && (front.current ? !front.current.over : shown.current?.at === path)
    const card = wants || there || selected ? undefined : front.current?.card
    const job = toFront.forJob()
    setIsWriting(true)
    showing.stopWaiting()
    showing.setIsLooking(Boolean(there))
    show(<Reply small={there ? 'Looking at it' : typed ? 'Keeping it' : 'Writing it'}>{words}</Reply>)
    const note = newNote(words)
    // Both at once, so nobody waits twice. What you typed is yours to the letter: it's only written out when you ask for that.
    const saving = save(note), making = make({
      client, save, note, signed: note.words, how: { ...(typed && { tidy: 'nothing' as const }), ...(wants && { wants }), ...(!wants && !there && job.doing), ...there?.how,
        ...(selected && { selected: { words: selected.words, canChange: false }, ...(before?.of === selected.words && before.at === about.here && { answered: { asked: before.asked, said: before.said } }) }),
      }, first: saving, isWanted, card, begin: job.begin,
      ...(wants !== 'words' && { look: async () => there?.sees ?? { unseen: 'picture' as const } }), isAboutScreen: Boolean(there),
    })
    const changeCard = async (to: string) => {
      const waits = front.current?.card
      if (waits) await waits.change(to).catch(() => {}); else tell({ words: 'That one isn’t waiting any more.' })
      say(null)
    }
    const meantSend = () => { void save(asDeleted(note)).catch(() => {}); void keep('Send', { typed: true }) }
    void making.then(({ note: got, written, unseen, job: began, why }) => {
      if (began) toFront.putJob(began)
      if (turn.current !== mine) return
      if (why === 'sign-in-first') enter()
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
  return { keep, stop, isWriting, toFront }
}
