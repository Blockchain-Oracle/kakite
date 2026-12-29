// What you signed or typed is kept at once, and then becomes the English you meant. The same in every place.
import { asFault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { newNote } from '@kakite/core/things'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSave } from '../data/things.ts'
import { Reply } from '../parts/reply.tsx'
import { useEnter } from './enter.tsx'
import { make } from '../data/making.ts'
import { Kept } from './kept.tsx'
import { isAboutPicture, Seen } from './seen.tsx'
import type { Selecting } from './about.tsx'
import type { Keep } from './shape-context.ts'
import type { Showing } from './showing.tsx'

/** Long enough to see that it's done, before being asked who you are. */
const SEE_IT_FIRST_MS = 1_600

export function useKeep(say: (answer: ReactNode) => void, path: string, showing: Showing, about: Selecting) {
  const client = useQueryClient()
  const save = useSave()
  const enter = useEnter()
  /** Only the last one speaks, and only while they're still here. */
  const turn = useRef(0), here = useRef(path)
  /** Up to this one, they pressed Escape. Then what they told Kakite to do doesn't happen, and nothing is said about it. */
  const stopped = useRef(0), stop = () => { stopped.current = turn.current }
  const [isWriting, setIsWriting] = useState(false)
  /** The last question about what they selected, so they can go on: "Easier, please." */
  const answered = useRef<{ at: string; of: string; asked: string; said: string }>(undefined)
  useEffect(() => { here.current = path }, [path])

  const keep: Keep = async (words, { signed, typed = false, wants } = {}) => {
    const mine = (turn.current += 1), isWanted = () => stopped.current < mine, show = (answer: ReactNode) => { if (turn.current === mine && isWanted() && here.current === path) say(answer) }
    // With a picture in front of them it's about that, until they put it away.
    const there = wants === 'words' ? undefined : showing.forQuestion(), selected = there || wants === 'words' ? undefined : about.now, before = answered.current
    setIsWriting(true)
    showing.stopWaiting()
    showing.setIsLooking(Boolean(there))
    show(<Reply small={there ? 'Looking at it' : typed ? 'Keeping it' : 'Writing it'}>{words}</Reply>)
    const note = newNote(words)
    // Both at once, so nobody waits twice. What you typed is yours to the letter: it's only written out when you ask for that.
    const saving = save(note), making = make({
      client, save, note, signed: note.words, how: { ...(typed && { tidy: 'nothing' as const }), ...(wants && { wants }), ...there?.how,
        ...(selected && { selected: { words: selected.words, canChange: false }, ...(before?.of === selected.words && before.at === about.here && { answered: { asked: before.asked, said: before.said } }) }),
      }, first: saving, isWanted,
      ...(wants !== 'words' && { look: async () => there?.sees ?? { unseen: 'picture' as const } }), isAboutScreen: Boolean(there),
    })
    void making.then(({ written, unseen }) => {
      if (turn.current !== mine) return
      setIsWriting(false)
      showing.setIsLooking(false)
      if (!isWanted()) return
      if (selected && written?.is === 'answer') answered.current = { at: about.here, of: selected.words, asked: words, said: written.english ?? written.words }
      // It's dealt with. "Shorter" is about what I just made, then.
      else if (selected && written) about.drop()
      if (there && written) showing.land(words, there.sees, written)
      if (unseen) showing.waitFor(() => void keep(words, { signed, typed }))
    })
    const kept = (person?: Person) => show(<Kept key={note.id} note={note} typed={typed} making={making} signed={signed} person={person} hadPicture={Boolean(there)} enter={enter} keep={keep} done={() => { stop(); say(null) }} />)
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
  return { keep, stop, isWriting }
}
