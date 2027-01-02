import { Hand } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { stackFrom } from '@kakite/core/now/waiting'
import { addressOf } from '@kakite/core/places'
import { useAudience } from '../../look/audience.ts'
import { useShared } from '../../use/links.ts'
import { device } from '../../engine/device.ts'
import { useKeySays } from '../../use/key-says.ts'
import { useThings, useToCards } from '../../use/things.ts'
import { isWaiting } from '@kakite/core/cards/card'
import type { Job } from '@kakite/core/kept/job'
import type { MyCard } from '@kakite/core/kept/kept'
import { CardOpen } from '../../moments/card.tsx'
import { ThrownAway } from '../../moments/thrown-away.tsx'
import { CardsOpen } from '../../moments/card-pile.tsx'
import { useDesk, useDeskDraft } from '../../frame/desk.tsx'
import { JobOpen } from '../../moments/job-page.tsx'
import { goesOnLater, jobLine } from '@kakite/core/kept/job-line'
import { WaitingFilm, WaitingWish } from '../../frame/kept-films.tsx'
import { KeepsNew } from '../../frame/keeps-new.tsx'
import { useWaits } from '../../frame/needs-you.tsx'
import { useShape } from '../../frame/shape-context.ts'
import { Go, useWhere } from '../../parts/which-window.tsx'
import { savedEntries } from '../library/saved.tsx'
import { JobMark } from '../../parts/saved-mark.tsx'
import { useDueTray } from './due-tray.tsx'
import { Ready, useReady } from './ready.tsx'
import { RoundLeaf } from './round-leaf.tsx'
import { useLyingRounds } from '../../use/rounds.ts'
import { useSignerRoom } from '../../use/signer-places.ts'
import { LetterSheet } from './letter-sheet.tsx'
import { One } from '../library/library.tsx'
import { Sheet } from './sheet.tsx'
import { Starters } from './starters.tsx'
import { isOnIt, needs, Pile, WaitingTab, WaitsBeside, type Waiting } from './waiting.tsx'

const TRAY = 3
const madeBy = (job: Job) => job.steps.flatMap(({ files = [] }) => files)
// A late connection must not replace an idle sheet minutes after launch.
const OPENING_MS = 5_000

// A group is a single decision. A direct /only link deliberately shows one member.
// The same renderer is used over a Mac app, outside the Home desk.
export function Opened({ id, isAlone }: { id: string; isAlone: boolean }) {
  const { cards, jobOf } = useThings(),
    toCards = useToCards(),
    { go } = useWhere(),
    job = jobOf(id),
    card = cards.find((one) => one.id === id)
  const together = card?.group && !isAlone ? cards.filter((one) => one.group === card.group).toReversed() : []
  const [was, setWas] = useState<string>(),
    [last, setLast] = useState<{ cards: MyCard[]; was: string }>(),
    shown = together.length > 1 ? together : card ? [card] : [],
    key = shown.map((one) => `${one.id} ${one.n}`).join()
  if (key && key !== last?.was) setLast({ cards: shown, was: key })
  if (card?.group && card.group !== was) setWas(card.group)
  // Thrown away, it stands there a moment longer, before anything it was part of.
  const gone = card
      ? []
      : (last?.cards ?? []).filter((one) => isWaiting(one) && !cards.some((its) => its.id === one.id)),
    [first, ...others] = gone
  if (first)
    return (
      <ThrownAway
        cards={gone}
        back={() =>
          void toCards({ do: 'undrop', id: first.id, also: others.map((one) => ({ id: one.id })) }).catch(() => {})
        }
        over={() => go('/home', true)}
      />
    )
  const current = job ?? (!card && was ? jobOf(was) : undefined)
  if (current) return <JobOpen key={current.id} job={current} from="home" />
  if (!card) return <One id={id} from="home" />
  return together.length > 1 ? <CardsOpen key={card.group} cards={together} /> : <CardOpen card={card} from="home" />
}

function SheetTab() {
  const key = useKeySays()
  const { value, letter } = useDeskDraft()
  const { start, clear } = useDesk()
  return (
    <div className="tray-middle sheet-tab">
      <button type="button" aria-label="Sign about this paper" onClick={start}>
        <Hand size={22} aria-hidden />
      </button>
      <Go to={['home']} className="new-sheet" onClick={clear}>
        <b dir="auto">{letter?.words || value.trim() || 'Sign or type anything'}</b>
        {key && <kbd>{key}</kbd>}
      </Go>
    </div>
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
  const { active, onPaper, paper } = useDesk(),
    { value, letter } = useDeskDraft(),
    { stage: signerStage } = useSignerRoom()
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
  const middle = onPaper || stack.length || (id && !count) ? <SheetTab /> : count ? <WaitingTab items={items} /> : null
  /** What needs them never gets lost under something else: it lies beside the blank sheet until they come back to it. */
  const waits =
    onPaper && !stack.length
      ? items.filter((item) => ![onPaper.id, ...onPaper.parts].some((one) => isOnIt(item, one)))
      : []
  const all = TRAY - Number(Boolean(middle)) - Number(waits.length > 0)
  const lies = onPaper && records.jobs.find((job) => job.id === onPaper.id),
    /** What it made, or is changing, lies there with it. */
    onIt = new Set([id, onPaper?.id, lies?.file, ...(onPaper?.parts ?? []), ...(lies ? madeBy(lies) : [])]),
    ready = useReady(onPaper?.id ?? id, !(id || onPaper || active || letter || value.trim()), onPaper?.parts),
    isReady = new Set(ready.flatMap((job) => [job.id, ...madeBy(job)]))
  const other = (entry: { id: string }) => !onIt.has(entry.id) && !occupied.has(entry.id)
  const going = jobs.filter((job) => other(job) && (job.stands === 'going' || goesOnLater(job) || isReady.has(job.id))),
    // However many timers there are, one that's being made keeps its place.
    due = useDueTray(all - Math.min(1, going.length)),
    working = going.slice(0, all - due.length),
    { lying } = useLyingRounds(),
    rounds = lying.filter(({ asked: [one] }) => !onIt.has(one?.group)).slice(0, all - due.length - working.length),
    /** They lie in that leaf, all of them together. */
    isInRound = new Set(lying.flatMap(({ asked }) => asked.flatMap(({ id: one, group }) => [one, group])))
  const recent = saved
    .filter((entry) => entry.recent && other(entry) && !isReady.has(entry.id) && !isInRound.has(entry.id))
    .slice(0, all - due.length - working.length - rounds.length)
  const sides = [
    ...working.map((job) =>
      isReady.has(job.id) ? (
        <Ready key={job.id} job={job} />
      ) : (
        <Go key={job.id} className="tray-item" data-working={job.stands === 'going'} to={['home', job.id]}>
          <b>{jobLine(job)}</b>
          <span className="tray-paper">
            <JobMark job={job} />
            <span>{job.asked}</span>
          </span>
        </Go>
      ),
    ),
    ...due,
    ...recent.map((entry) => (
      <Go key={entry.id} className="tray-item" to={[entry.place ?? 'library', entry.id]}>
        {entry.preview()}
      </Go>
    )),
    ...rounds.map((round) => <RoundLeaf key={round.id} round={round} />),
  ]
  if (waits.length) sides.splice(1, 0, <WaitsBeside key="waits" items={waits} />)
  const firstDay =
    !id && !returning && !count && !sides.length && !jobs.length && !records.things.length && !records.files.length
  return (
    <section className="home-desk on-paper" aria-label="Home" data-busy={active} data-front={id ? 'work' : 'sheet'}>
      <h1 className="sr">Home</h1>
      <KeepsNew />
      {id ? (
        <div className="front-paper" data-waiting={stack.length || undefined}>
          {!!stack.length && (
            <>
              <h2>{needs(stack)}.</h2>
              <Pile stack={stack} />
            </>
          )}
          <div className="paper-face">
            <div ref={signerStage} className="signer-stage" />
            <Front key={id + '/' + (only ?? '')} id={id} only={only !== undefined} item={stack[0]} />
          </div>
          {/* What Kakite says about it, or beside it: "I remembered", "Nothing went out". */}
          <div ref={paper.answer} className="paper-answer under-it" role="status" />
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
