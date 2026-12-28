import { newNote } from '@kakite/core/things'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { asFault } from '@kakite/core/faults'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, type ReactNode } from 'react'
import { useFilms } from '../data/films.ts'
import { useSave, useThings } from '../data/things.ts'
import { useEnter } from '../frame/enter.tsx'
import { WaitingFilm } from '../frame/kept-films.tsx'
import { Kept, make } from '../frame/kept.tsx'
import { useAsk, useShape } from '../frame/shape.tsx'
import type { Signed } from '../frame/signing.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { Reply } from '../parts/reply.tsx'
import { ThingLine } from '../parts/thing.tsx'

const LATELY = 3
/** Long enough to see that it's done, before being asked who you are. */
const SEE_IT_FIRST_MS = 1_600

export function Home() {
  const client = useQueryClient()
  const save = useSave()
  const enter = useEnter()
  const { say } = useShape()
  const { things, loading } = useThings()
  const films = useFilms()

  /** Only the last one speaks, and only while they're still here. */
  const turn = useRef(0)
  useEffect(() => () => { turn.current += 1 }, [])
  const keep = async (words: string, { signed, typed = false }: { signed?: Signed | undefined; typed?: boolean } = {}) => {
    const mine = (turn.current += 1), show = (answer: ReactNode) => { if (turn.current === mine) say(answer) }
    show(<Reply small={typed ? 'Keeping it' : 'Writing it'}>{words}</Reply>)
    const note = newNote(words)
    // Both at once, so nobody waits twice. What you typed is yours to the letter: it's only written out when you ask for that.
    const saving = save(note), making = make({ client, save, note, signed: note.words, tidy: typed ? 'nothing' : undefined, first: saving })
    try {
      const person = await saving
      show(<Kept key={note.id} note={note} typed={typed} making={making} signed={signed} person={person} enter={enter} done={() => say(null)} />)
      if (person?.guest && person.worked === FREE_BEFORE_SIGN_IN) setTimeout(enter, SEE_IT_FIRST_MS)
    } catch (error) {
      const fault = asFault(error)
      show(<Reply small={words}>{fault.says}</Reply>)
      if (fault.code === 'sign-in-first') enter()
    }
  }
  useAsk({ says: 'Sign or type anything', typed: (words, signed) => void keep(words, signed ? { signed } : { typed: true }) })

  return (
    <>
      <header className="head"><h1>{waits(films.length)}</h1></header>
      {films.map((film) => <WaitingFilm key={film.id} film={film} keep={(words) => keep(words)} />)}
      {loading && <Loading />}
      {!loading && !things.length && !films.length && <Empty title="Sign or type something, and I’ll keep it.">It’ll be here when you come back.</Empty>}
      {things.length > 0 && (
        <>
          <h2 className="part first">Lately</h2>
          <div className="list">{things.slice(0, LATELY).map((thing) => <ThingLine key={thing.id} thing={thing} />)}</div>
        </>
      )}
    </>
  )
}

const waits = (many: number) => (many ? `${many === 1 ? 'One thing’s' : `${many} things are`} waiting for you` : 'Nothing’s waiting for you')
