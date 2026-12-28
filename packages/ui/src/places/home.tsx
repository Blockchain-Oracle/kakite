import { Hand } from 'lucide-react'
import { useFilms } from '../data/films.ts'
import { useKind } from '../data/things.ts'
import { WaitingFilm } from '../frame/kept-films.tsx'
import { KeepsNew } from '../frame/keeps-new.tsx'
import { useShape } from '../frame/shape-context.ts'
import { Loading } from '../parts/empty.tsx'
import { ThingLine } from '../parts/thing.tsx'

const LATELY = 3
/** Pressed, they're really written. */
const TRY = ['Say happy birthday to Maya', 'Tell my landlord the kitchen tap leaks', 'Buy eggs, rice and soap']

export function Home() {
  const { keep } = useShape()
  const { things, loading } = useKind('note')
  const films = useFilms()
  return (
    <>
      <header className="head"><h1>{films.length ? <>Waiting for you <small>{films.length}</small></> : 'Nothing’s waiting for you'}</h1></header>
      <KeepsNew />
      {films.map((film) => <WaitingFilm key={film.id} film={film} keep={keep} />)}
      {loading && <Loading />}
      {!loading && !things.length && !films.length && (
        <section className="tries">
          <h2 className="part first">Try one</h2>
          <ul>{TRY.map((one) => <li key={one}><button type="button" onClick={() => void keep(one)}><Hand size={20} aria-hidden />{one}</button></li>)}</ul>
        </section>
      )}
      {things.length > 0 && (
        <>
          <h2 className="part first">Lately</h2>
          <div className="list">{things.slice(0, LATELY).map((thing) => <ThingLine key={thing.id} thing={thing} />)}</div>
        </>
      )}
    </>
  )
}
