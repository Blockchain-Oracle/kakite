import { newNote, nextOf, type Change } from '@kakite/core/things'
import type { Person } from '@kakite/core/me'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { asFault } from '@kakite/core/faults'
import { useEffect, useState } from 'react'
import { useFilms } from '../data/films.ts'
import { useSave, useThings } from '../data/things.ts'
import { useEnter } from '../frame/enter.tsx'
import { WaitingFilm } from '../frame/kept-films.tsx'
import { useNote } from '../frame/note.tsx'
import { useAsk, useShape } from '../frame/shape.tsx'
import type { Doubt, Signed } from '../frame/signing.tsx'
import { Go } from '../frame/where.tsx'
import { YourWords } from '../frame/your-words.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { Reply } from '../parts/reply.tsx'
import { ThingLine } from '../parts/thing.tsx'

const LATELY = 3
/** Long enough to see that it's done, before being asked who you are. */
const SEE_IT_FIRST_MS = 1_600

export function Home() {
  const save = useSave()
  const enter = useEnter()
  const { say } = useShape()
  const { things, loading } = useThings()
  const films = useFilms()

  const keep = async (words: string, signed?: Signed) => {
    say(<Reply small="Keeping it">{words}</Reply>)
    const note = newNote(words)
    try {
      const person = await save(note)
      say(<Kept note={note} signed={signed} person={person} enter={enter} done={() => say(null)} />)
      if (person?.guest && person.worked === FREE_BEFORE_SIGN_IN) setTimeout(enter, SEE_IT_FIRST_MS)
    } catch (error) {
      const fault = asFault(error)
      say(<Reply small={words}>{fault.says}</Reply>)
      if (fault.code === 'sign-in-first') enter()
    }
  }
  useAsk({ says: 'Sign or type anything', typed: keep })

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

type KeptProps = { note: Change; signed: Signed | undefined; person: Person | undefined; enter: () => void; done: () => void }

function Kept({ note, signed, person, enter, done }: KeptProps) {
  const save = useSave()
  const tell = useNote()
  const [now, setNow] = useState(note)
  const [doubt, setDoubt] = useState<Doubt>()
  // They have their words by now. This only speaks up when a second look saw something else.
  useEffect(() => { signed?.check().then(setDoubt, () => {}) }, [signed])
  const change = (words: string) => {
    setDoubt(undefined)
    if (words === now.words) return
    const next = nextOf(now, { words })
    setNow(next)
    void save(next).catch((error) => tell({ words: asFault(error).says }))
  }
  const left = person?.guest ? FREE_BEFORE_SIGN_IN - person.worked : undefined
  return (
    <>
      <YourWords small="Kept" words={now.words} doubt={doubt} change={change} />
      <div className="reply after">
        <div className="gap">
          <Go className="dark white" to={['library', note.id]}>See it</Go>
          {left === FREE_BEFORE_SIGN_IN - 1 && <button type="button" className="dark" onClick={enter}>Sign in</button>}
          {left !== undefined && <button type="button" className="dark" onClick={done}>Later</button>}
        </div>
        {left === FREE_BEFORE_SIGN_IN - 1 && <p className="fine">Sign in, and it’s on your other devices too.</p>}
        {left === 1 && <p className="fine">One more, and then sign in to keep them.</p>}
      </div>
    </>
  )
}
