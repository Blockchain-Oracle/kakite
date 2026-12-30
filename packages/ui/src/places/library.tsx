import { gapsIn, isOver, saidToGap } from '@kakite/core/cards'
import { didOf, isOpen, type Job } from '@kakite/core/jobs'
import { changeOf, nextOf, type Body, type Change } from '@kakite/core/things'
import { shownOf, whatIs } from '@kakite/core/files'
import { ChevronDown, Hand, Pencil, Send, StickyNote, Trash2, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { use, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { asFault } from '@kakite/core/faults'
import { ENGLISH, languageName } from '@kakite/core/languages'
import { useWays } from '../data/me.ts'
import { hasShare } from '../data/give-out.ts'
import { cannotSay } from '../data/answering.ts'
import { theLast } from '../data/last.ts'
import { asDraft, isDraft } from '../data/making.ts'
import { useShared } from '../data/links.ts'
import { asChange, isKind, useSave, useThings, type Of } from '../data/things.ts'
import { writeIt } from '../data/writing.ts'
import { CardOpen, titleOf } from '../frame/card.tsx'
import { notYet, useNote } from '../frame/note.tsx'
import { AsksGap, saysOpen, WithGaps } from '../frame/gaps.tsx'
import { useDesk } from '../frame/desk.tsx'
import { TimerList } from '../frame/timers.tsx'
import { howItWent, toWhom, useCanPutIn, useSendOut } from '../frame/send-out.tsx'
import { sendsVoice, Voiced } from '../frame/voiced.tsx'
import { USUAL, useInFront, useSaysHow, useShape } from '../frame/shape-context.ts'
import { Own, SignIt } from '../frame/signer.tsx'
import { MovingContext, useWhere } from '../frame/where.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { typeHere } from '../parts/focus.ts'
import { goesOnLater, JobOpen } from '../frame/job.tsx'
import { MadeLine } from '../parts/made.tsx'
import { CardLine, JobLine, TalkLine, ThingLine, whatIsWrong } from '../parts/thing.tsx'
import { dayOf, timeOf } from '../parts/when.ts'
import { Back, type From } from './back.tsx'
import { MadeOpen } from './made.tsx'
import { KeptTalkOpen } from './kept-talk.tsx'
import { SharedLine, SharedOpen } from './shared.tsx'

export function Library() {
  const { path } = use(MovingContext)
  const { inside: [id, shows], go } = useWhere()
  const data = useThings(), links = useShared()
  const { cards, jobOf, files, things } = data
  const talk = things.filter(isKind('talk')).find(one => one.id === id)
  const link = links.find(one => one.id === id)
  const file = files.find(one => one.id === id), card = cards.find(one => one.id === id), job = jobOf(id)
  const space = useRef<HTMLDivElement>(null)
  const [over, overlay] = useState(false)
  const { type } = useDesk()
  useLayoutEffect(() => {
    const node = space.current
    if (!node) return
    // Measure after navigation takes its share. Keep a single reader
    // mounted when the sidebar folds or the window crosses this width.
    const measure = () => overlay(node.clientWidth < parseFloat(getComputedStyle(node).fontSize) * besideInEm)
    const watch = new ResizeObserver(measure)
    watch.observe(node)
    measure()
    return () => watch.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (!id) return
    const root = space.current
    const back = root?.querySelector<HTMLElement>('[data-selected] .item') ?? document.activeElement
    const reader = root?.querySelector<HTMLElement>('.library-aside')
    reader?.focus({ preventScroll: true })
    return () => {
      if (back instanceof HTMLElement && back.isConnected && root?.contains(back)) back.focus({ preventScroll: true })
    }
  }, [id])
  useEffect(() => {
    if (!id) return
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      if (document.querySelector('[role="dialog"], .shape:not([hidden]), [role="alertdialog"]')) return
      if (event.target instanceof Element && event.target.closest('textarea, input, select, [contenteditable]')) return
      event.preventDefault()
      go('/library', true)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [id, go])
  const detail = talk ? <KeptTalkOpen thing={talk} from="library" />
    : link ? <SharedOpen shared={link} />
    : file ? <MadeOpen file={file} shows={shows} from="library" />
    : job ? <JobOpen job={job} from="library" />
    : card ? <CardOpen card={card} from="library" />
    : id ? <One id={id} from="library" /> : null
  // A second selection changes the same pane. Back goes to the list.
  return <MovingContext value={{ path, go: (next, replace) => go(next, replace ?? Boolean(id && (next === '/library' || next.startsWith('/library/')))) }}>
    <div ref={space} className="library-space" data-over={over || undefined}>
      <div className="library-pane" inert={Boolean(id && over)}><All data={data} links={links} /></div>
      {id && <>
        {over && <button type="button" className="library-shade" tabIndex={-1} aria-label="Return to Library" onClick={() => go('/library', true)} />}
        <aside key={id} className="library-aside" tabIndex={-1} data-wide={talk ? '' : undefined} aria-label="Saved item">
          {job ? detail : <>
            <div className="library-other">{detail}</div>
            <footer className="reading-actions"><button type="button" className="btn" onClick={type}><Hand size={20} aria-hidden />Sign or type</button></footer>
          </>}
        </aside>
      </>}
    </div>
  </MovingContext>
}

const besideInEm = 50
const searchHint = 'What are you looking for?'
const cleanQuery = (words: string) => words.trim().replace(/[.!?]+$/, '')
const timerDate = (item: Of<'timer'>) => item.body.ends ?? item.madeAt
const monthYear = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
const monthOf = (at: string) => monthYear.format(new Date(at))
const namesOf = (names: (string | undefined)[]) => names.filter((name): name is string => Boolean(name?.trim()))
const kinds = ['Notes', 'Conversations', 'Messages', 'Files', 'Questions', 'Signed links'] as const
type Entry = { later?: boolean; id: string; at: string; kind: typeof kinds[number]; line: ReactNode; people: string[]; words: (string | undefined)[] }

function Filter({ label, value, choices, choose }: { label: string; value: string; choices: string[]; choose: (next: string) => void }) {
  return <label className="library-filter"><span>{value || label}</span><ChevronDown size={14} aria-hidden />
    <select aria-label={label} value={value} onChange={e => choose(e.target.value)}>
      <option value="">{label}</option>
      {choices.map(one => <option key={one}>{one}</option>)}
    </select>
  </label>
}

/** What it made stands in the list by itself. */
const onlyMade = (job: Job) => { const did = didOf(job); return did.length > 0 && did.every(({ files }) => files?.length) }

type Records = { data: ReturnType<typeof useThings>; links: ReturnType<typeof useShared> }

function libraryIndex({ data: { things, files, jobs, cards }, links }: Records, up: boolean) {
  const entries: Entry[] = []
  for (const thing of things.filter(isKind('note'))) entries.push({
    id: thing.id, at: thing.madeAt, kind: 'Notes', words: [thing.words], people: namesOf([thing.body.to]), line: <ThingLine thing={thing} />,
  })
  for (const thing of things.filter(isKind('talk'))) entries.push({
    id: thing.id, at: thing.madeAt, kind: 'Conversations', people: namesOf(thing.body.people.map(one => one.name)),
    words: [thing.words, thing.body.app, thing.body.agreed?.short, ...thing.body.lines.flatMap(one => [one.words, one.english, one.theirs])],
    line: <TalkLine thing={thing} />,
  })
  for (const card of cards.filter(isOver)) entries.push({
    id: card.id, at: card.stoodAt, kind: 'Messages', people: card.to.map(reader => reader.name), words: [card.words, titleOf(card), card.about, card.app], line: <CardLine card={card} in="library" />,
  })
  for (const file of shownOf(files)) entries.push({
    id: file.id, at: file.madeAt, kind: 'Files', people: [], words: [file.name, file.asked, whatIs(file.kind), 'Kakite'], line: <MadeLine file={file} all={files} />,
  })
  for (const job of jobs) {
    if (!isOpen(job) && onlyMade(job)) continue
    const later = goesOnLater(job)
    const turns = [job, ...(job.talked ?? [])]
    const rows = turns.flatMap(turn => turn.rows ?? [])
    entries.push({
      id: job.id, later, at: later && job.wakesAt ? job.wakesAt : job.stoodAt, kind: 'Questions',
      people: namesOf(rows.map(row => row.who)),
      words: [...turns.flatMap(turn => [turn.asked, turn.says]), ...rows.flatMap(row => [row.what, row.app, row.when]), ...didOf(job).flatMap(step => [step.says, step.app])],
      line: <JobLine job={job} in="library" />,
    })
  }
  for (const link of links) entries.push({
    id: link.id, at: link.madeAt, kind: 'Signed links', people: [], words: [link.words, 'Signed link'], line: <SharedLine shared={link} />,
  })
  const all = entries.filter(entry => Boolean(entry.later) === up).toSorted((a, b) => up ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at))
  const clocks = things.filter(isKind('timer')), timers = up ? clocks : []
  const months = [...new Set([...all.map(item => monthOf(item.at)), ...timers.map(item => monthOf(timerDate(item)))])]
  const people = [...new Set(all.flatMap(item => item.people))].toSorted((a, b) => a.localeCompare(b))
  return { all, months, timers, people, empty: !entries.length && !clocks.length }
}

function FirstLibrary({ upcoming }: { upcoming: boolean }) {
  const examples = upcoming
    ? ['“Set a timer for ten minutes.”', '“Remind me tomorrow at eight.”']
    : ['Whoever you write to, with your words', 'What I do for you, and in which app', 'Notes, cards and talks you keep']
  return <section className="first-library">
    <h2>{upcoming ? 'What will happen by itself shows up here.' : 'What you sign shows up here.'}</h2>
    <ul>{examples.map(example => <li key={example}>{example}</li>)}</ul>
  </section>
}

function All({ data, links }: Records) {
  const { inside: [selected] } = useWhere()
  const { loading, fault, stale, retry } = data
  const { sign, ask, keep } = useShape(), { active, isForKakite } = useDesk()
  const [up, upcoming] = useState(false), [text, search] = useState('')
  const [kind, filter] = useState(''), [month, when] = useState(''), [person, who] = useState('')
  const field = useRef<HTMLInputElement>(null)
  // Keep the index across keystrokes. Only this view owns the query.
  const { all, months, timers, people, empty } = useMemo(() => libraryIndex({ data, links }, up), [data, links, up])
  const first = !loading && !fault && !stale && empty
  useEffect(() => {
    if (selected || first) return
    ask({ says: searchHint, search: { finds: true, says: searchHint, typeInstead: () => field.current?.focus(), got: query => search(cleanQuery(query)) } })
    return () => ask(USUAL)
  }, [selected, first, ask])
  const words = text.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  const found = all.filter(item => {
    if ((kind && item.kind !== kind) || (month && monthOf(item.at) !== month) || (person && !item.people.includes(person))) return false
    if (!words.length) return true
    const inHere = [item.kind, ...item.people, ...item.words].join(' ').toLocaleLowerCase()
    return words.every(word => inHere.includes(word))
  })
  const days = Map.groupBy(found, ({ at }) => dayOf(at))
  const clear = () => { search(''); who(''); when(''); filter('') }
  const change = (next: boolean) => { if (next !== up) { clear(); upcoming(next) } }
  const filtered = Boolean(text || kind || month || person)
  const running = timers.filter(item => !person && (!month || monthOf(timerDate(item)) === month) && words.every(word => ('timer ' + item.words).toLocaleLowerCase().includes(word)))
  return <>
    <h1 className="sr">Library</h1>
    <div className="library-top">
      <div className="library-tabs" role="group" aria-label="Library">
        <button type="button" aria-pressed={!up} onClick={() => change(false)}>So far</button>
        <button type="button" aria-pressed={up} onClick={() => change(true)}>Coming up</button>
      </div>
      <div className="library-search" role="search" hidden={first}>
        <button type="button" aria-label="Sign what you’re looking for" disabled={active} onClick={() => sign({ finds: true, typeInstead: () => field.current?.focus(), says: searchHint, got: query => search(cleanQuery(query)) })}><Hand size={21} aria-hidden /></button>
        <input ref={field} value={text} aria-label={searchHint} placeholder={searchHint} autoComplete="off" enterKeyHint="search" onChange={e => search(e.target.value)}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') { e.preventDefault(); if (text) search(''); else field.current?.blur() }
            if (e.key === 'Enter' && isForKakite(text.trim())) { e.preventDefault(); void keep(text.trim(), { typed: true }); search('') }
          }} />
        {text && <button type="button" aria-label="Clear search" onClick={() => { search(''); field.current?.focus() }}><X size={18} aria-hidden /></button>}
      </div>
    </div>
    <div className="library-days" key={up ? 'later' : 'past'}>
      {(all.length > 0 || timers.length > 0 || filtered) && <div className="library-filters">
        <Filter label="Any month" value={month} choices={months} choose={when} />
        <div>
          {!up && <Filter label="Everything" value={kind} choices={kinds.filter(k => all.some(one => one.kind === k))} choose={filter} />}
          {(people.length > 0 || person) && <Filter label="Everyone" value={person} choices={people} choose={who} />}
          {filtered && <button type="button" onClick={clear}>Clear</button>}
        </div>
      </div>}
      {loading && !fault && <Loading />}
      {(fault || stale) && <div className="refresh-desk" role="status">
        <span>{fault ? <Own>{fault.says}</Own> : 'Showing your last saved work.'}</span>
        <button onClick={() => void retry()}>Try again</button>
      </div>}
      {running.length > 0 && <TimerList things={running} />}
      {first && <FirstLibrary upcoming={up} />}
      {!first && !loading && !fault && !found.length && !running.length && <Empty title={filtered ? 'I didn’t find that.' : up ? 'Nothing coming up.' : 'What you sign shows up here.'} />}
      {[...days].map(([day, theirs]) => (
        <section className="library-day" key={day}>
          <h2>{day}</h2>
          <ul>{theirs.map(({ id, line }) => <li key={id} data-selected={id === selected || undefined}>{line}</li>)}</ul>
        </section>
      ))}
    </div>
  </>
}

/** A sentence stands big. A whole letter has to fit. */
const BIG_UNTIL = 90
const isLong = (words: string) => words.length > BIG_UNTIL || words.includes('\n')

/** One of them, from the Library, or a letter that waits on Home. */
export function One({ id, from }: { id: string; from: From }) {
  const { things, loading } = useThings(), thing = things.filter(isKind('note')).find((one) => one.id === id)
  return thing ? <Opened thing={thing} from={from} /> : <><Back to={from} />{loading ? <Loading /> : <Empty title="This one isn’t here any more." />}</>
}

function Opened({ thing, from }: { thing: Of<'note'>; from: From }) {
  const { go } = useWhere()
  const note = useNote()
  const save = useSave()
  const client = useQueryClient()
  const { tidy } = useWays()
  const [tidying, setTidying] = useState(false)
  const [changing, setChanging] = useState<{ words: string; saw: string[] }>()
  const { id, kind, words, body, madeAt, saw } = thing, { went } = body, draft = isDraft(thing)
  /** Kept here either way. A note only when it isn't on the server yet. */
  const send = (change: Change) => save(change).catch((error) => note(notYet(error)))
  const remove = () => {
    const gone = changeOf({ id, saw, kind, words: '', body, madeAt, gone: true })
    void send(gone)
    go(`/${from}`)
    note({ words: 'Deleted', undo: () => void send(nextOf(gone, { words, body, gone: false })) })
  }
  const { signed, language, english } = body, out = useSendOut(asChange(thing), (next) => void send(next)), canPutIn = useCanPutIn(), isStill = changing === undefined
  // "Shorter" is about this one now, also when it's from last week.
  useEffect(() => { if (draft) theLast.is(id) }, [draft, id])
  /** What nobody told Kakite is open in it. In another language it's asked in English, and written there anew. */
  const gaps = draft && isStill ? gapsIn({ words: english ?? words }) : [], [gap] = gaps, [isVoice, setIsVoice] = useState(false), showsVoice = isVoice && draft && isStill && !gap, [isFilling, setIsFilling] = useState(false)
  const fill = async (to: string, says: string) => {
    if (!language) return swap(to, body, says)
    setIsFilling(true)
    try { const written = await writeIt(client, to, { tidy: 'little', language }); swap(written.words, { ...body, english: written.english ?? to }, says) } catch (error) { note({ words: asFault(error).says }) }
    setIsFilling(false)
  }
  useSaysHow(draft && isStill && !gap)
  useInFront(draft && isStill ? { said(what) { if (what === 'hold') return undefined; if (what === 'send' && gap) return saysOpen(gap); if (what === 'send' && !sendsVoice(id)) void out.send(); if (what === 'drop') remove(); return what === 'back' ? 'Nothing went out. It waits on Home.' : '' }, ...(gap && { heard: (said: string) => { const to = saidToGap(english ?? words, gap, said); if (!to?.words) return to?.says; void fill(to.words, to.says); return '' } }) } : undefined)
  /** Other words, and what they came from. One press brings the last ones back. */
  const swap = (to: string, its: Body<'note'>, says: string) => {
    const now = changeOf({ id, saw, kind, words: to, body: its, madeAt, gone: false })
    void send(now)
    note({ words: says, undo: () => void send(nextOf(now, { words, body })) })
  }
  const tidyIt = async () => {
    setTidying(true)
    try {
      const written = await writeIt(client, words, { tidy: tidy === 'nothing' ? 'little' : tidy, language: ENGLISH })
      if (written.words === words) note({ words: 'There’s nothing to tidy' })
      else swap(written.words, { signed: words }, 'Tidied')
    } catch (error) {
      note({ words: asFault(error).says })
    }
    setTidying(false)
  }
  const keep = () => {
    const now = changing?.words.trim()
    // What was there when they began. If it changed on another device meanwhile, both are kept. The English belonged to the old words, so it isn't what these say.
    if (now && now !== words) { const { went: _, english: __, ...rest } = body; void send(changeOf({ id, saw: changing?.saw ?? saw, kind, words: now, body: rest, madeAt, gone: false })) }
    setChanging(undefined)
  }

  return (
    <>
      <Back to={from} />
      <article className={draft ? 'one letter' : 'one'} data-lit={draft && isStill ? '' : undefined}>
        <div className="who">
          <span className="mark">{body.to === undefined ? <StickyNote size={21} aria-hidden /> : <Send size={20} aria-hidden />}</span>
          <span><b>{toWhom(body) ?? 'A note to yourself'}</b><small>{whatIsWrong(thing) ?? (went ? howItWent(went) : draft ? `Not sent yet. Written ${dayOf(madeAt).toLowerCase()} at ${timeOf(madeAt)}` : `${dayOf(madeAt)} at ${timeOf(madeAt)}`)}</small></span>
        </div>
        {changing === undefined
          ? <h1 className="words" data-long={isLong(words) ? '' : undefined} lang={language} dir="auto"><WithGaps words={words} gaps={draft ? gapsIn({ words }) : []} /></h1>
          : <textarea className="words" data-long={isLong(words) ? '' : undefined} aria-label="Change it" value={changing.words} ref={typeHere} onChange={(typed) => setChanging({ ...changing, words: typed.target.value })} onKeyDown={(press) => { if (press.key === 'Escape') setChanging(undefined); if (press.key === 'Enter' && (press.metaKey || press.ctrlKey)) keep() }} />}
        {gap && <AsksGap words={english ?? words} gaps={gaps} busy={isFilling} put={(to, says) => void fill(to, says)} />}
        {showsVoice && !out.asks && <div className="says-so voiced"><Voiced note={asChange(thing)} out={out} words={() => { setIsVoice(false); if (cannotSay(thing)) void out.send() }} /></div>}
        {!showsVoice && out.is === 'press' && <p className="soft asks-you">Press Send, and pick the app. That needs your finger.</p>}
        {out.is === 'not in' && <p className="soft asks-you">It didn’t go in. It’s still here.</p>}
        {went?.how === 'given' && isStill && <p className="soft asks-you">Press Send in that app, if you haven’t yet.</p>}
        {out.asks && isStill ? <><p className="soft asks-you">{out.asks.says}</p><div className="gap"><Button onClick={out.asks.yes}>Yes</Button><Button look="plain" onClick={out.notYet}>Not yet</Button></div></> : !showsVoice && <div className="gap">
          {changing === undefined
            ? <>{canPutIn && draft && !gap && <Button onClick={() => void out.putIn()}>Put it in the box</Button>}{draft && !gap && <Button look={canPutIn ? 'plain' : 'main'} onClick={() => void out.send()}><Send size={19} aria-hidden />{hasShare() ? 'Send' : 'Email it'}</Button>}<SignIt words={english ?? words} isOnPage />{draft && !gap && <Button look="plain" onClick={() => setIsVoice(true)}>As a voice message</Button>}<Button look={draft ? 'plain' : 'main'} onClick={() => setChanging({ words, saw })}><Pencil size={19} aria-hidden />Change it</Button>{went && body.to !== undefined && <Button look="plain" onClick={() => void send(asDraft(asChange(thing)))}>It still waits</Button>}{!draft && !went && hasShare() && <Button look="plain" onClick={() => void out.send()}>Send</Button>}{!gap && <Copy className="btn plain" words={words} {...(draft && { did: () => out.went('copied') })} />}{!signed && !language && !body.offered && <Button look="plain" busy={tidying} onClick={() => void tidyIt()}>Tidy it</Button>}<Button look="round" aria-label="Delete" onClick={remove}><Trash2 size={20} aria-hidden /></Button></>
            : <><Button onClick={keep}>Keep this</Button><Button look="plain" onClick={() => setChanging(undefined)}>Cancel</Button></>}
        </div>}
        {english !== undefined && changing === undefined && (
          <div className="first-said">
            <h2 className="part">In English, before I wrote it in {languageName(language ?? ENGLISH)}</h2>
            <p>{english}</p>
          </div>
        )}
        {signed && signed !== english && changing === undefined && (
          <div className="first-said">
            <h2 className="part">Your own words</h2>
            <p>{signed}</p>
            <Button look="plain" onClick={() => swap(signed, {}, 'Back to your own words')}>Go back to this</Button>
          </div>
        )}
      </article>
    </>
  )
}
