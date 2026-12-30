import { Sheet, Starters } from './sheet.tsx'
import { useDesk, useDeskDraft } from '../frame/desk.tsx'
import { LetterSheet } from './letter-sheet.tsx'
import { Fragment, useState } from 'react'
import { useFilms } from '../data/films.ts'
import { isOver } from '@kakite/core/cards'
import { useShared } from '../data/links.ts'
import { isDraft } from '../data/making.ts'
import { isKind, useThings } from '../data/things.ts'
import { useWishes } from '../data/wishes.ts'
import { CardOpen, CardsOpen } from '../frame/card.tsx'
import { useShape } from '../frame/shape-context.ts'
import { WaitingFilm, WaitingWish } from '../frame/kept-films.tsx'
import { KeepsNew } from '../frame/keeps-new.tsx'
import { useWaits } from '../frame/needs-you.tsx'
import { useWhere } from '../frame/where.tsx'
import { CardLine, DraftLine, JobLine } from '../parts/thing.tsx'
import { goesOnLater, JobOpen } from '../frame/job.tsx'
import { savedEntries } from '../parts/saved.tsx'
import { Timers } from '../frame/timers.tsx'
import { One } from './library.tsx'

const LATELY = 3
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
  const { active, onPaper } = useDesk()
  const { letter } = useDeskDraft()
  const data = useThings(), links = useShared()
  const { things: all, cards, jobs: asked, files, loading, fault, stale, retry, returning } = data
  const { keep } = useShape()
  const films = useFilms(), wishes = useWishes()
  const notes = all.filter(isKind('note')), drafts = notes.filter(isDraft)
  /** These need them. The others go on by themselves, and what waits for a yes is there as its card. */
  const asking = [...asked.filter(({ stands }) => stands === 'asking'), ...asked.filter(({ stands }) => stands === 'stuck')], going = asked.filter((job) => job.stands === 'going' || goesOnLater(job))
  /** Things of one job are one line here. */
  const groups = [...Map.groupBy(cards.filter((card) => card.doubt || !isOver(card)), ({ id, group }) => group ?? id).values()]
  const awaiting = new Set(wishes.map(({ id }) => id))
  const lately = savedEntries({ data, links }).filter(entry => entry.recent && entry.id !== onPaper && !awaiting.has(entry.id)).slice(0, LATELY)
  const { count } = useWaits()
  const [more, expand] = useState(false)
  const waiting = [
    ...groups.map(its => <CardLine key={its[0]!.id} card={its.find(c => c.doubt) ?? its[0]!} in="home" of={its.length} />),
    ...drafts.map(thing => <DraftLine key={thing.id} thing={thing} />),
    ...asking.map(job => <JobLine key={job.id} job={job} in="home" />),
    ...films.map(film => <WaitingFilm key={film.id} film={film} />),
    ...wishes.map(one => <WaitingWish key={one.id} {...one} keep={keep} />),
  ]
  const work = [...going.filter(job => job.id !== onPaper).map(job => <JobLine key={job.id} job={job} in="home" />), ...lately.map(item => <Fragment key={item.id}>{item.line()}</Fragment>)]
  const room = LATELY - Number(Boolean(count))
  const firstDay = !returning && !count && !work.length && !asked.length && !all.length && !files.length
  const need = count === groups.length ? groups.every(group => group.some(c => c.doubt)) ? 'your answer' : groups.some(group => group.some(c => c.doubt)) ? 'you' : 'your yes' : 'you'
  const summary = count === 1 ? 'One thing needs ' + need : count + ' things need ' + need
  return (
    <section className="home-desk" aria-label="Home" data-busy={active}>
      <h1 className="sr">Home</h1>
      <KeepsNew />
      <Timers />
      {letter ? <LetterSheet letter={letter} /> : <Sheet />}
      {(fault || stale) && <div className="refresh-desk" role="status">
        <span>{fault ? 'I couldn’t load your work.' : 'Showing your last saved work.'}</span>
        <button onClick={() => void retry()}>Try again</button>
      </div>}
      {loading ? <div className="desk-loading" role="status"><span className="sr">Loading your work</span><i /><i /><i /></div>
        : firstDay ? (!fault && !stale && <Starters />) :
          <section className="paper-tray" aria-label="Your work" data-open={more}>
            {count > 0 && <button className="stack-summary" aria-expanded={more} onClick={() => expand(!more)}>{summary}</button>}
            {more && count > 0 && <div className="list waiting">{waiting}</div>}
            <div className="recent-work">{work.slice(0, more ? undefined : room)}</div>
            {work.length > room && !count && <button className="all-work" onClick={() => expand(!more)}>{more ? 'Show less' : 'Show all'}</button>}
          </section>}
    </section>
  )
}
