// What you signed or typed is kept at once, and then becomes the English you meant. The same in every place.
import { asFault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { newNote } from '@kakite/core/things'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, type ReactNode } from 'react'
import { useSave } from '../data/things.ts'
import { Reply } from '../parts/reply.tsx'
import { useEnter } from './enter.tsx'
import { make } from '../data/making.ts'
import { Kept } from './kept.tsx'
import type { Keep } from './shape-context.ts'

/** Long enough to see that it's done, before being asked who you are. */
const SEE_IT_FIRST_MS = 1_600

export function useKeep(say: (answer: ReactNode) => void, path: string): Keep {
  const client = useQueryClient()
  const save = useSave()
  const enter = useEnter()
  /** Only the last one speaks, and only while they're still here. */
  const turn = useRef(0), here = useRef(path)
  useEffect(() => { here.current = path }, [path])

  return async (words, { signed, typed = false } = {}) => {
    const mine = (turn.current += 1), show = (answer: ReactNode) => { if (turn.current === mine && here.current === path) say(answer) }
    show(<Reply small={typed ? 'Keeping it' : 'Writing it'}>{words}</Reply>)
    const note = newNote(words)
    // Both at once, so nobody waits twice. What you typed is yours to the letter: it's only written out when you ask for that.
    const saving = save(note), making = make({ client, save, note, signed: note.words, how: typed ? { tidy: 'nothing' } : {}, first: saving })
    const kept = (person?: Person) => show(<Kept key={note.id} note={note} typed={typed} making={making} signed={signed} person={person} enter={enter} done={() => say(null)} />)
    try {
      const person = await saving
      kept(person)
      if (person?.guest && person.worked === FREE_BEFORE_SIGN_IN) setTimeout(enter, SEE_IT_FIRST_MS)
    } catch (error) {
      const fault = asFault(error)
      // A text they saved is on this device. That works without internet too.
      if (fault.code !== 'sign-in-first' && (await making).written?.is === 'saved') return kept()
      show(<Reply small={words}>{fault.says}</Reply>)
      if (fault.code === 'sign-in-first') enter()
    }
  }
}
