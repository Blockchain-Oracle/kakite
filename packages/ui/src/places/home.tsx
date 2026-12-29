import { Hand } from 'lucide-react'
import { useFilms } from '../data/films.ts'
import { isOver } from '@kakite/core/cards'
import { isDraft } from '../data/making.ts'
import { isKind, useThings } from '../data/things.ts'
import { CardOpen, CardsOpen } from '../frame/card.tsx'
import { WaitingFilm } from '../frame/kept-films.tsx'
import { KeepsNew } from '../frame/keeps-new.tsx'
import { useShape } from '../frame/shape-context.ts'
import { useWhere } from '../frame/where.tsx'
import { Loading } from '../parts/empty.tsx'
import { CardLine, DraftLine, ThingLine } from '../parts/thing.tsx'
import { One } from './library.tsx'

const LATELY = 3
/** Pressed, they're really written. */
const TRY = ['Say happy birthday to Maya', 'Tell my landlord the kitchen tap leaks', 'Buy eggs, rice and soap']

export function Home() {
  const { inside: [id, only] } = useWhere()
  return id ? <Opened key={id} id={id} isAlone={only !== undefined} /> : <All />
}

/** One that waits. Things of one job are opened together, because one yes is for all of them. */
function Opened({ id, isAlone }: { id: string; isAlone: boolean }) {
  const { cards } = useThings(), card = cards.find((one) => one.id === id), together = card?.group && !isAlone ? cards.filter(({ group }) => group === card.group).toReversed() : []
  if (!card) return <One id={id} from="home" />
  return together.length > 1 ? <CardsOpen cards={together} /> : <CardOpen card={card} from="home" />
}

function All() {
  const { keep } = useShape()
  const { things: all, cards, loading } = useThings()
  const films = useFilms()
  const notes = all.filter(isKind('note')), drafts = notes.filter(isDraft), things = notes.filter((note) => !isDraft(note))
  /** Things of one job are one line here. */
  const jobs = [...Map.groupBy(cards.filter((card) => !isOver(card)), ({ id, group }) => group ?? id).values()]
  const count = drafts.length + jobs.length + films.length
  return (
    <>
      <header className="head"><h1>{count ? <>Waiting for you <small>{count}</small></> : 'Nothing’s waiting for you'}</h1></header>
      <KeepsNew />
      {drafts.length + jobs.length > 0 && (
        <div className="list waiting">
          {jobs.map((its) => <CardLine key={its[0]!.id} card={its[0]!} in="home" of={its.length} />)}
          {drafts.map((thing) => <DraftLine key={thing.id} thing={thing} />)}
        </div>
      )}
      {films.map((film) => <WaitingFilm key={film.id} film={film} keep={keep} />)}
      {loading && <Loading />}
      {!loading && !things.length && !count && (
        <section className="tries">
          <h2 className="part first">Try one</h2>
          <ul>{TRY.map((one) => <li key={one}><button type="button" onClick={() => void keep(one)}><Hand size={20} aria-hidden />{one}</button></li>)}</ul>
        </section>
      )}
      {things.length > 0 && (
        <>
          <h2 className={count ? 'part' : 'part first'}>Lately</h2>
          <div className="list">{things.slice(0, LATELY).map((thing) => <ThingLine key={thing.id} thing={thing} />)}</div>
        </>
      )}
    </>
  )
}
