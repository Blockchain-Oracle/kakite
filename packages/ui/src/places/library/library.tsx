import { isOver } from '@kakite/core/cards/card'
import { isKind } from '@kakite/core/kept/kept'
import { Hand, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { CardOpen } from '../../moments/card.tsx'
import { isSend } from '@kakite/core/cards/says'
import { useDesk } from '../../frame/desk.tsx'
import { JobOpen } from '../../moments/job-page.tsx'
import { useShape, USUAL } from '../../frame/shape-context.ts'
import { SignOrType } from '../../parts/sign-or-type.tsx'
import { DueList } from './due-list.tsx'
import { Own } from '../../moments/sign-it.tsx'
import { Empty, Loading } from '../../parts/empty.tsx'
import { Tabs } from '../../parts/tabs.tsx'
import { useWhere, WindowProvider } from '../../parts/which-window.tsx'
import { Word } from '../../parts/word.tsx'
import { useCalendar } from '../../use/calendar.ts'
import { isTimed } from '../../use/due.ts'
import { isLookout } from '@kakite/core/kept/lookout'
import { useShared } from '../../use/links.ts'
import { useMe } from '../../use/me.ts'
import { useNote } from '../../use/note.ts'
import { useThings } from '../../use/things.ts'
import { Back, type From } from '../back.tsx'
import { KeptTalkOpen } from '../kept-talk.tsx'
import { MadeOpen } from '../made.tsx'
import { SharedOpen } from '../shared.tsx'
import { LibraryBin, useBin } from './bin.tsx'
import { dateOf, frequent, LibraryDay, localDay, useToday } from './day.tsx'
import { letterCommand, SavedLetter } from './letter.tsx'
import { LibraryMonth } from './month.tsx'
import { Opened } from './opened.tsx'
import { LibraryPeople } from './people.tsx'
import { kinds, savedEntries, type Records } from './saved.tsx'

export function Library() {
  const account = useMe().data?.person?.id
  return (
    <LibraryBin key={account}>
      <Visit />
    </LibraryBin>
  )
}

function Visit() {
  const { marked, undo } = useBin()
  const before = useRef(marked)
  const tell = useNote()
  const {
    inside: [id, shows],
    path,
    go,
  } = useWhere()
  const data = useThings(),
    links = useShared()
  const { cards, jobOf, files, things } = data
  const talk = things.filter(isKind('talk')).find((one) => one.id === id)
  const link = links.find((one) => one.id === id)
  const file = files.find((one) => one.id === id),
    card = cards.find((one) => one.id === id),
    job = jobOf(id)
  const handed = things
    .filter(isKind('note'))
    .find((one) => one.id === id && one.body.to !== undefined && one.body.went)
  const letter = card && isSend(card) && isOver(card) ? card : handed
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
  useLayoutEffect(() => {
    if (id && marked.has(id)) {
      go('/library', true)
      return
    }
    for (const [key, one] of marked) {
      if (before.current.has(key)) continue
      const button = space.current?.querySelector<HTMLButtonElement>('[data-undo="' + CSS.escape(key) + '"]')
      if (button && button.getClientRects().length) button.focus({ preventScroll: true })
      else tell({ words: one.label + ' deleted', undo: () => undo(key) })
    }
    before.current = marked
  }, [id, marked, go, tell, undo])
  const detail = talk ? (
    <KeptTalkOpen thing={talk} from="library" />
  ) : link ? (
    <SharedOpen shared={link} />
  ) : file ? (
    <MadeOpen file={file} shows={shows} from="library" />
  ) : job ? (
    <JobOpen job={job} from="library" />
  ) : letter ? (
    <SavedLetter record={letter} />
  ) : card ? (
    <CardOpen card={card} from="library" />
  ) : id ? (
    <One id={id} from="library" />
  ) : null
  // A second selection changes the same pane. Back goes to the list.
  return (
    <WindowProvider
      go={(next, replace) =>
        go(
          id && next === path ? '/library' : next,
          replace ?? Boolean(id && (next === '/library' || next.startsWith('/library/'))),
        )
      }
    >
      <div ref={space} className="library-space" data-over={over || undefined}>
        <div className="library-pane" inert={Boolean(id && over)}>
          <All hasLetter={Boolean(letter)} data={data} links={links} root={space} />
        </div>
        {id && (
          <>
            {over && (
              <button
                type="button"
                className="library-shade"
                tabIndex={-1}
                aria-label="Return to Library"
                onClick={() => go('/library', true)}
              />
            )}
            <aside
              key={id}
              className="library-aside"
              tabIndex={-1}
              data-wide={talk ? '' : undefined}
              aria-label="Saved item"
            >
              {job || letter || link ? (
                detail
              ) : (
                <>
                  <div className="library-other">{detail}</div>
                  <footer className="reading-actions">
                    <button type="button" className="btn" onClick={type}>
                      <Hand size={20} aria-hidden />
                      Sign or type
                    </button>
                  </footer>
                </>
              )}
            </aside>
          </>
        )}
      </div>
    </WindowProvider>
  )
}

const besideInEm = 50
const searchHint = 'What are you looking for?'
const cleanQuery = (words: string) => words.trim().replace(/[.!?]+$/, '')
const recentWeeks = 4
const daysPerWeek = 7
function libraryIndex(records: Records, up: boolean, today: Date) {
  const entries = savedEntries(records)
  const all = entries.filter((entry) => Boolean(entry.later) === up).map((entry) => ({ ...entry, ...entry.search() }))
  if (up) all.reverse()
  const clocks = records.data.things.filter(isTimed),
    timers = up ? clocks : [],
    watched = records.data.things.filter(isLookout),
    lookouts = up ? watched : []
  // People are search terms. Only the server can associate two receipts.
  const since = localDay(today, -recentWeeks * daysPerWeek)
  const people = [...new Set([...frequent(all.filter((entry) => Date.parse(entry.at) >= since)), ...frequent(all)])]
  return { all, timers, lookouts, people, empty: !entries.length && !clocks.length && !watched.length }
}

function FirstLibrary({ upcoming }: { upcoming: boolean }) {
  const examples = upcoming
    ? ['“Set a timer for ten minutes.”', '“Remind me tomorrow at eight.”']
    : [
        'Whoever you write to, with your words',
        'What I do for you, and in which app',
        'Notes, cards and talks you keep',
      ]
  return (
    <section className="first-library">
      <h2>{upcoming ? 'What will happen by itself shows up here.' : 'What you sign shows up here.'}</h2>
      <ul>
        {examples.map((example) => (
          <li key={example}>{example}</li>
        ))}
      </ul>
    </section>
  )
}

function All({
  data,
  links,
  root,
  hasLetter,
}: Omit<Records, 'data'> & { data: ReturnType<typeof useThings> } & {
  hasLetter: boolean
  root: RefObject<HTMLDivElement | null>
}) {
  const {
    inside: [selected],
  } = useWhere()
  const { loading, fault, stale, retry } = data
  const { sign, ask, keep } = useShape(),
    { active, isForKakite } = useDesk()
  const [up, upcoming] = useState(false),
    [text, search] = useState('')
  const [kind, filter] = useState(''),
    [person, who] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  // Keep the index across keystrokes. Only this view owns the query.
  const today = useToday()
  const { all, timers, lookouts, people, empty } = useMemo(
    () => libraryIndex({ data: data.records, links }, up, today),
    [data.records, links, up, today],
  )
  const first = !loading && !fault && !stale && empty
  useEffect(() => {
    if (selected || first) return
    ask({
      says: searchHint,
      search: {
        field,
        finds: true,
        says: searchHint,
        typeInstead: () => field.current?.focus(),
        got: (query) => search(cleanQuery(query)),
      },
    })
    return () => ask(USUAL)
  }, [selected, first, ask])
  const words = text.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  const found = all.filter((item) => {
    if ((kind && item.kind !== kind) || (person && !item.people.includes(person))) return false
    if (!words.length) return true
    const inHere = [item.kind, ...item.people, ...item.words].join(' ').toLocaleLowerCase()
    return words.every((word) => inHere.includes(word))
  })
  const days = Map.groupBy(found, ({ at }) => localDay(new Date(at)))
  const dates = new Map<number, string | undefined>()
  if (!up)
    for (const [day, entries] of days) {
      const saved = entries.filter((entry) => !entry.inProgress)
      if (saved.length) dates.set(day, frequent(saved)[0])
    }
  const calendar = useCalendar(data.apps, dates, !stale && !loading && !fault)
  const criteria = JSON.stringify([text, person, kind])
  const previous = useRef(criteria)
  useLayoutEffect(() => {
    if (criteria !== previous.current) list.current?.scrollTo({ top: 0 })
    previous.current = criteria
  }, [criteria])
  const oldest = [...dates.keys()].at(-1)
  const clear = () => {
    search('')
    who('')
    filter('')
  }
  const change = (next: boolean) => {
    if (next !== up) {
      clear()
      upcoming(next)
    }
  }
  const filtered = Boolean(text || kind || person)
  const isFound = (item: { kind: string; words: string }) =>
      !person && words.every((word) => `${item.kind} ${item.words}`.toLocaleLowerCase().includes(word)),
    running = timers.filter(isFound),
    waitedFor = lookouts.filter(isFound),
    isNothingDue = !running.length && !waitedFor.length
  return (
    <>
      <h1 className="sr">Library</h1>
      <div className="library-top">
        <Tabs
          name="Library"
          on={up ? 'later' : 'past'}
          go={(to) => change(to === 'later')}
          tabs={[
            { id: 'past', says: 'So far' },
            { id: 'later', says: 'Coming up' },
          ]}
        />
        {!first && (
          <SignOrType
            className="library-search"
            says={searchHint}
            signs="Sign what you’re looking for"
            type="search"
            enterKeyHint="search"
            field={field}
            isBusy={active}
            sign={() =>
              sign({
                field,
                finds: true,
                ...(hasLetter && { command: letterCommand }),
                typeInstead: () => field.current?.focus(),
                says: searchHint,
                got: (query) => search(cleanQuery(query)),
              })
            }
            words={text}
            change={search}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                if (text) search('')
                else field.current?.blur()
              }
              if (e.key === 'Enter' && (isForKakite(text.trim()) || (hasLetter && letterCommand(text)))) {
                e.preventDefault()
                void keep(text.trim(), { typed: true })
                search('')
              }
            }}
          >
            {text && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  search('')
                  field.current?.focus()
                }}
              >
                <X size={18} aria-hidden />
              </button>
            )}
          </SignOrType>
        )}
      </div>
      <div ref={list} className="library-days" key={up ? 'later' : 'past'}>
        {dates.size > 0 && <LibraryMonth calendar={calendar} today={today} days={dates} list={list} root={root} />}
        {!up && (all.length > 0 || filtered) && (
          <div className="library-filters">
            {(people.length > 0 || person) && (
              <LibraryPeople names={people} selected={person} choose={who} root={root} />
            )}
            <Word
              name="What kind"
              is={kind}
              of={['', ...kinds.filter((k) => k === kind || all.some((one) => one.kind === k))].map((id) => ({
                id,
                says: id || 'Everything',
              }))}
              pick={filter}
            />
            {filtered && (
              <button type="button" onClick={clear}>
                Clear
              </button>
            )}
          </div>
        )}
        {loading && !fault && <Loading />}
        {(fault || stale) && (
          <div className="refresh-desk" role="status">
            <span>{fault ? <Own>{fault.says}</Own> : 'Showing your last saved work.'}</span>
            <button onClick={() => void retry()}>Try again</button>
          </div>
        )}
        {!isNothingDue && <DueList things={running} lookouts={waitedFor} />}
        {first && <FirstLibrary upcoming={up} />}
        {!first && !loading && !fault && !found.length && isNothingDue && (
          <Empty
            title={filtered ? 'I didn’t find that.' : up ? 'Nothing coming up.' : 'What you sign shows up here.'}
          />
        )}
        {[...days].map(([day, entries]) => (
          <LibraryDay
            slip={calendar.slips.get(day)?.[0]}
            key={day}
            day={day}
            today={today}
            entries={entries}
            selected={selected}
            fold={!up && !words.length}
          />
        ))}
        {!filtered && dates.size > 1 && oldest !== undefined && (
          <p className="library-start">You started here, on {dateOf(oldest, today)}.</p>
        )}
      </div>
    </>
  )
}

/** A sentence stands big. A whole letter has to fit. */
const BIG_UNTIL = 90
export const isLong = (words: string) => words.length > BIG_UNTIL || words.includes('\n')

/** One of them, from the Library, or a letter that waits on Home. */
export function One({ id, from }: { id: string; from: From }) {
  const { things, loading } = useThings(),
    thing = things.filter(isKind('note')).find((one) => one.id === id)
  return thing ? (
    <Opened thing={thing} from={from} />
  ) : (
    <>
      <Back to={from} />
      {loading ? <Loading /> : <Empty title="This one isn’t here any more." />}
    </>
  )
}
