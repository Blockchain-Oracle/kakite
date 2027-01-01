import { Hand, Video } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { stackFrom, type Waiting as Any } from '@kakite/core/now/waiting'
import { addressOf } from '@kakite/core/places'
import { useAudience } from '../look/audience.ts'
import { useShared } from '../use/links.ts'
import { device } from '../engine/device.ts'
import { useThings } from '../use/things.ts'
import type { useWishes } from '../use/wishes.ts'
import type { KeptFilm } from '../engine/kept/films.ts'
import { CardOpen } from '../moments/card.tsx'
import { CardMark } from '../moments/card-head.tsx'
import { titleOf } from '@kakite/core/cards/says'
import { CardsOpen } from '../moments/card-pile.tsx'
import { useDesk, useDeskDraft } from '../frame/desk.tsx'
import { JobOpen } from '../moments/job-page.tsx'
import { goesOnLater, jobLine } from '@kakite/core/kept/job-line'
import { WaitingFilm, WaitingWish } from '../frame/kept-films.tsx'
import { KeepsNew } from '../frame/keeps-new.tsx'
import { useWaits } from '../frame/needs-you.tsx'
import { useShape } from '../frame/shape-context.ts'
import { AllDue } from '../frame/due.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'
import { savedEntries } from './library/saved.tsx'
import { JobMark, NoteMark } from '../parts/saved-mark.tsx'
import { LetterSheet } from './letter-sheet.tsx'
import { One } from './library/library.tsx'
import { Sheet, Starters } from './sheet.tsx'

type Waiting = Any<KeptFilm, ReturnType<typeof useWishes>[number]>
const TRAY = 3,
  PILE = 3
// A late connection must not replace an idle sheet minutes after launch.
const OPENING_MS = 5_000
const number = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

// A group is a single decision. A direct /only link deliberately shows one member.
// The same renderer is used over a Mac app, outside the Home desk.
export function Opened({ id, isAlone }: { id: string; isAlone: boolean }) {
  const { cards, jobOf } = useThings(),
    job = jobOf(id),
    card = cards.find((one) => one.id === id)
  const together = card?.group && !isAlone ? cards.filter((one) => one.group === card.group).toReversed() : []
  const [was, setWas] = useState<string>()
  if (card?.group && card.group !== was) setWas(card.group)
  const current = job ?? (!card && was ? jobOf(was) : undefined)
  if (current) return <JobOpen key={current.id} job={current} from="home" />
  if (!card) return <One id={id} from="home" />
  return together.length > 1 ? <CardsOpen key={card.group} cards={together} /> : <CardOpen card={card} from="home" />
}

function needs(items: Waiting[]) {
  const disputed = items.filter((item) => item.kind === 'cards' && item.cards.some((c) => c.doubt)).length
  const what =
    disputed === items.length
      ? 'your answer'
      : !disputed && items.every((item) => item.kind === 'cards')
        ? 'your yes'
        : 'you'
  return (number[items.length] ?? items.length) + (items.length === 1 ? ' thing needs ' : ' things need ') + what
}

function mark(item: Waiting) {
  switch (item.kind) {
    case 'cards':
      return <CardMark card={item.card} />
    case 'draft':
      return <NoteMark to={item.note.body.to} />
    case 'job':
      return <JobMark job={item.job} />
    case 'film':
      return <Video size={22} />
    case 'wish':
      return <NoteMark to={item.wish.note.body.to} />
  }
}
function label(item: Waiting) {
  switch (item.kind) {
    case 'cards':
      return titleOf(item.card)
    case 'draft':
      return item.note.body.to || item.note.words
    case 'job':
      return item.job.asked
    case 'film':
      return item.film.words || 'Something you signed'
    case 'wish':
      return item.wish.words
  }
}

// The back sheets are just handles. No duplicate editors, countdowns,
// signing targets or keyboard listeners are mounted under the front sheet.
function Pile({ stack }: { stack: Waiting[] }) {
  const behind = stack.slice(1, PILE)
  return (
    <div className="paper-edges" data-count={behind.length}>
      {stack.length > PILE && (
        <Go className="another-pile" to={['home', stack[PILE]!.id]} replace>
          {stack.length - PILE} more
        </Go>
      )}
      {behind.toReversed().map((item) => (
        <Go key={item.id} className="paper-edge" to={['home', item.id]} replace>
          {mark(item)}
          <b dir="auto">{label(item)}</b>
        </Go>
      ))}
    </div>
  )
}

function SheetTab() {
  const [keys, show] = useState<string[]>([])
  useEffect(() => {
    void device()
      .key?.now()
      .then((key) => show(key.says))
  }, [])
  const { value, letter } = useDeskDraft()
  const { start } = useDesk()
  const mac = Boolean(device().over)
  const paper = (
    <Go to={['home']} className={mac ? 'new-sheet' : 'tray-middle'}>
      {!mac && <Hand size={22} aria-hidden />}
      <b dir="auto">{letter?.words || value.trim() || 'Sign or type anything'}</b>
      {!!keys.length && <kbd>{keys.join(' ')}</kbd>}
    </Go>
  )
  return mac ? (
    <div className="tray-middle mac-sheet">
      <button type="button" aria-label="Sign about this paper" onClick={start}>
        <Hand size={22} aria-hidden />
      </button>
      {paper}
    </div>
  ) : (
    paper
  )
}

function WaitingTab({ items }: { items: Waiting[] }) {
  return (
    <Go to={['home', items[0]!.id]} className="tray-middle" data-pile={items.length > 1}>
      <span aria-hidden className="waiting-faces">
        {items.slice(0, 2).map((item) => (
          <span key={item.id}>{mark(item)}</span>
        ))}
      </span>
      <b>{needs(items)}</b>
    </Go>
  )
}

function Front({ id, only, item }: { id: string; only: boolean; item: Waiting | undefined }) {
  const { keep } = useShape()
  const { go } = useWhere()
  const local = item?.kind === 'film' || item?.kind === 'wish'
  const startedHere = useRef(local)
  useLayoutEffect(() => {
    if (startedHere.current && !local) go('/home', true)
  }, [local, go])
  if (item?.kind === 'film')
    return (
      <div className="offline-paper">
        <WaitingFilm film={item.film} />
      </div>
    )
  if (item?.kind === 'wish')
    return (
      <div className="offline-paper">
        <WaitingWish {...item.wish} keep={keep} />
      </div>
    )
  return <Opened id={id} isAlone={only} />
}

export function Home() {
  const {
    inside: [id, only],
    go,
  } = useWhere()
  const { active, onPaper } = useDesk(),
    { value, letter } = useDeskDraft()
  const { data, items, occupied, count } = useWaits(),
    links = useShared()
  const { records, jobs, loading, fault, stale, retry, returning } = data
  const stack = stackFrom(items, id)
  // Mac starts with work waiting. Never replace a paper once the person
  // has typed, signed, chosen a paper, or explicitly returned to the sheet.
  const entered = useRef(false),
    { quiet } = useAudience()
  useLayoutEffect(() => {
    if (!device().over) return
    const timer = setTimeout(() => {
      entered.current = true
    }, OPENING_MS)
    return () => clearTimeout(timer)
  }, [])
  useLayoutEffect(() => {
    if (!device().over || entered.current) return
    const choose = () => {
      entered.current = true
    }
    if (quiet || id || active || onPaper || value || letter || fault || stale) {
      choose()
      return
    }
    if (!loading && items[0]) {
      choose()
      go(addressOf('home', items[0].id), true)
      return
    }
    // A restored empty copy can be followed by a real pile. Never
    // interrupt even the first keystroke while the response is in flight.
    window.addEventListener('pointerdown', choose, true)
    window.addEventListener('keydown', choose, true)
    return () => {
      window.removeEventListener('pointerdown', choose, true)
      window.removeEventListener('keydown', choose, true)
    }
  }, [loading, items, id, active, onPaper, value, letter, fault, stale, go, quiet])
  // Move on only after a verified delivery. A failure, doubt, or another
  // device changing its mind still needs the original paper in front.
  const pending = useRef<string>(undefined)
  useLayoutEffect(() => {
    if (!id || active || loading || stale || fault || quiet) {
      pending.current = undefined
      return
    }
    const card = data.cards.find((c) => c.id === id)
    if (pending.current === id && card?.stands === 'sent' && !card.doubt && !stack.length && only === undefined) {
      pending.current = undefined
      const next = items[0]
      go(next ? addressOf('home', next.id) : '/home', true)
    } else pending.current = card && (card.stands === 'counting' || card.stands === 'sending') ? id : undefined
  }, [id, active, loading, stale, fault, quiet, data.cards, stack.length, items, only, go])
  const saved = useMemo(() => savedEntries({ data: records, links }), [records, links])
  const middle = stack.length || (id && !count) ? <SheetTab /> : count ? <WaitingTab items={items} /> : null
  const room = TRAY - Number(Boolean(middle))
  const other = (entry: { id: string }) => entry.id !== id && entry.id !== onPaper && !occupied.has(entry.id)
  const working = jobs.filter((job) => other(job) && (job.stands === 'going' || goesOnLater(job))).slice(0, room)
  const recent = saved.filter((entry) => entry.recent && other(entry)).slice(0, room - working.length)
  const sides = [
    ...working.map((job) => (
      <Go key={job.id} className="tray-item" data-working={job.stands === 'going'} to={['home', job.id]}>
        <b>{jobLine(job)}</b>
        <span className="tray-paper">
          <JobMark job={job} />
          <span>{job.asked}</span>
        </span>
      </Go>
    )),
    ...recent.map((entry) => (
      <Go key={entry.id} className="tray-item" to={[entry.place ?? 'library', entry.id]}>
        {entry.preview()}
      </Go>
    )),
  ]
  const firstDay =
    !id && !returning && !count && !sides.length && !jobs.length && !records.things.length && !records.files.length
  return (
    <section className="home-desk" aria-label="Home" data-busy={active} data-front={id ? 'work' : 'sheet'}>
      <h1 className="sr">Home</h1>
      <KeepsNew />
      <AllDue />
      {id ? (
        <div className="front-paper" data-waiting={stack.length || undefined}>
          {!!stack.length && (
            <>
              <h2>{needs(stack)}.</h2>
              <Pile stack={stack} />
            </>
          )}
          <div className="paper-face">
            <Front key={id + '/' + (only ?? '')} id={id} only={only !== undefined} item={stack[0]} />
          </div>
        </div>
      ) : letter ? (
        <LetterSheet letter={letter} />
      ) : (
        <Sheet />
      )}
      {(fault || stale) && (
        <div className="refresh-desk" role="status">
          <span>{fault ? 'I couldn’t load your work.' : 'Showing your last saved work.'}</span>
          <button onClick={() => void retry()}>Try again</button>
        </div>
      )}
      {loading ? (
        <div className="desk-loading" role="status">
          <span className="sr">Loading your work</span>
          <i />
          <i />
          <i />
        </div>
      ) : firstDay ? (
        !fault && !stale && <Starters />
      ) : (
        (middle || sides.length > 0) && (
          <nav className="paper-tray" aria-label="Your work" data-middle={Boolean(middle)}>
            {sides[0]}
            {middle}
            {sides.slice(1)}
          </nav>
        )
      )}
    </section>
  )
}
