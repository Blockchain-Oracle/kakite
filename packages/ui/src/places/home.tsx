import { newNote } from '@kakite/core/things'
import type { Person } from '@kakite/core/me'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { asFault } from '../data/ask.ts'
import { useSave, useThings } from '../data/things.ts'
import { useEnter } from '../frame/enter.tsx'
import { Reply, useAsk, useShape } from '../frame/shape.tsx'
import { Go } from '../frame/where.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { ThingLine } from '../parts/thing.tsx'

const LATELY = 3
/** Long enough to see that it's done, before being asked who you are. */
const SEE_IT_FIRST_MS = 1_600

export function Home() {
  const save = useSave()
  const enter = useEnter()
  const { say } = useShape()
  const { things, loading } = useThings()

  const keep = async (words: string) => {
    say(<Reply small="Keeping it">{words}</Reply>)
    const note = newNote(words)
    try {
      const person = await save(note)
      say(<Kept id={note.id} words={words} person={person} enter={enter} done={() => say(null)} />)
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
      <header className="head"><h1>Nothing’s waiting for you</h1></header>
      {loading && <Loading />}
      {!loading && !things.length && <Empty title="Type something, and I’ll keep it.">It’ll be here when you come back.</Empty>}
      {things.length > 0 && (
        <>
          <h2 className="part first">Lately</h2>
          <div className="list">{things.slice(0, LATELY).map((thing) => <ThingLine key={thing.id} thing={thing} />)}</div>
        </>
      )}
    </>
  )
}

type KeptProps = { id: string; words: string; person: Person | undefined; enter: () => void; done: () => void }

function Kept({ id, words, person, enter, done }: KeptProps) {
  const left = person?.guest ? FREE_BEFORE_SIGN_IN - person.worked : undefined
  return (
    <Reply small="Kept" more={
      <>
        <div className="gap">
          <Go className="dark white" to={['library', id]}>See it</Go>
          {left === FREE_BEFORE_SIGN_IN - 1 && <button type="button" className="dark" onClick={enter}>Sign in</button>}
          {left !== undefined && <button type="button" className="dark" onClick={done}>Later</button>}
        </div>
        {left === FREE_BEFORE_SIGN_IN - 1 && <p className="fine">Sign in, and it’s on your other devices too.</p>}
        {left === 1 && <p className="fine">One more, and then sign in to keep them.</p>}
      </>
    }>{words}</Reply>
  )
}
