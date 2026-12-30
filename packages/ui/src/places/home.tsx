import { Hand } from 'lucide-react'
import { useState } from 'react'
import { useFilms } from '../data/films.ts'
import { isOver } from '@kakite/core/cards'
import { shownOf } from '@kakite/core/files'
import { isDraft } from '../data/making.ts'
import { isKind, useThings } from '../data/things.ts'
import { useWishes } from '../data/wishes.ts'
import { CardOpen, CardsOpen } from '../frame/card.tsx'
import { PageHead } from '../frame/page-head.tsx'
import { WaitingFilm, WaitingWish } from '../frame/kept-films.tsx'
import { KeepsNew } from '../frame/keeps-new.tsx'
import { useWaits } from '../frame/needs-you.tsx'
import { useShape } from '../frame/shape-context.ts'
import { useWhere } from '../frame/where.tsx'
import { Loading } from '../parts/empty.tsx'
import { CardLine, DraftLine, JobLine, ThingLine } from '../parts/thing.tsx'
import { goesOnLater, JobOpen } from '../frame/job.tsx'
import { MadeLine } from '../parts/made.tsx'
import { Timers } from '../frame/timers.tsx'
import { One } from './library.tsx'

const LATELY = 3
/** Pressed, they're really written. */
const TRY = ['Say happy birthday to Maya', 'Tell my landlord the kitchen tap leaks', 'Buy eggs, rice and soap']

export function Home() {
  const { inside: [id, only] } = useWhere()
  return id ? <Opened key={id} id={id} isAlone={only !== undefined} /> : <All />
}

/** One that waits. Things of one job are opened together, because one yes is for all of them. */
export function Opened({ id, isAlone }: { id: string; isAlone: boolean }) {
  const { cards, jobOf } = useThings(), job = jobOf(id), card = cards.find((one) => one.id === id), together = card?.group && !isAlone ? cards.filter(({ group }) => group === card.group).toReversed() : []
  // The card went while they looked at it. What it was for is still there.
  const [was, setWas] = useState<string>(), after = card ? undefined : jobOf(was)
  if (card?.group && card.group !== was) setWas(card.group)
  if (job ?? after) return <JobOpen key={(job ?? after)!.id} job={(job ?? after)!} from="home" />
  if (!card) return <One id={id} from="home" />
  return together.length > 1 ? <CardsOpen cards={together} /> : <CardOpen card={card} from="home" />
}

function All() {
  const { keep } = useShape()
  const { things: all, cards, jobs: asked, files, loading } = useThings()
  const films = useFilms(), wishes = useWishes()
  const notes = all.filter(isKind('note')), drafts = notes.filter(isDraft), things = notes.filter((note) => !isDraft(note) && !wishes.some(({ id }) => id === note.id))
  /** These need them. The others go on by themselves, and what waits for a yes is there as its card. */
  const asking = [...asked.filter(({ stands }) => stands === 'asking'), ...asked.filter(({ stands }) => stands === 'stuck')], going = asked.filter((job) => job.stands === 'going' || goesOnLater(job))
  /** Things of one job are one line here. */
  const groups = [...Map.groupBy(cards.filter((card) => !isOver(card)), ({ id, group }) => group ?? id).values()]
  /** What they wrote and what was made for them, the newest first. */
  const lately = [...things.map((thing) => ({ at: thing.madeAt, line: <ThingLine key={thing.id} thing={thing} /> })), ...shownOf(files).map((file) => ({ at: file.madeAt, line: <MadeLine key={file.id} file={file} all={files} /> }))].toSorted((a, b) => b.at.localeCompare(a.at)).slice(0, LATELY)
  const { count } = useWaits()
  return (
    <>
      <PageHead place="home" name="Home">{count ? <>Waiting for you <small>{count}</small></> : 'Nothing’s waiting for you'}</PageHead>
      <KeepsNew />
      <Timers />
      {drafts.length + groups.length + asking.length > 0 && (
        <div className="list waiting">
          {groups.map((its) => <CardLine key={its[0]!.id} card={its[0]!} in="home" of={its.length} />)}
          {drafts.map((thing) => <DraftLine key={thing.id} thing={thing} />)}
          {asking.map((job) => <JobLine key={job.id} job={job} in="home" />)}
        </div>
      )}
      {going.length > 0 && <><h2 className={count ? 'part' : 'part first'}>Going on</h2><div className="list">{going.map((job) => <JobLine key={job.id} job={job} in="home" />)}</div></>}
      {films.map((film) => <WaitingFilm key={film.id} film={film} keep={keep} />)}
      {wishes.map((one) => <WaitingWish key={one.id} {...one} keep={keep} />)}
      {loading && <Loading />}
      {!loading && !lately.length && !count && !asked.length && (
        <section className="tries">
          <h2 className="part first">Try one</h2>
          <ul>{TRY.map((one) => <li key={one}><button type="button" onClick={() => void keep(one)}><Hand size={20} aria-hidden />{one}</button></li>)}</ul>
        </section>
      )}
      {lately.length > 0 && (
        <>
          <h2 className={count + going.length ? 'part' : 'part first'}>Lately</h2>
          <div className="list">{lately.map(({ line }) => line)}</div>
        </>
      )}
    </>
  )
}
