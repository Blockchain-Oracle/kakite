import { gapsIn, isOver, saidToGap } from '@kakite/core/cards'
import { changeOf, nextOf, type Body, type Change } from '@kakite/core/things'
import { ChevronDown, Hand, Pencil, Send, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { use, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { asFault } from '@kakite/core/faults'
import { ENGLISH, languageName } from '@kakite/core/languages'
import { useCalendar } from '../data/calendar.ts'
import { useMe, useWays } from '../data/me.ts'
import { hasShare } from '../data/give-out.ts'
import { cannotSay } from '../data/answering.ts'
import { theLast } from '../data/last.ts'
import { asDraft, isDraft } from '../data/making.ts'
import { useShared } from '../data/links.ts'
import { asChange, isKind, useSave, useThings, type Of } from '../data/things.ts'
import { writeIt } from '../data/writing.ts'
import { CardOpen, isSend } from '../frame/card.tsx'
import { notYet, useNote } from '../frame/note.tsx'
import { AsksGap, saysOpen, WithGaps } from '../frame/gaps.tsx'
import { useDesk } from '../frame/desk.tsx'
import { TimerList } from '../frame/timers.tsx'
import { howItWent, useCanPutIn, useSendOut } from '../frame/send-out.tsx'
import { sendsVoice, Voiced } from '../frame/voiced.tsx'
import { USUAL, useInFront, useSaysHow, useShape } from '../frame/shape-context.ts'
import { Own, SignIt } from '../frame/signer.tsx'
import { MovingContext, useWhere } from '../frame/where.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { typeHere } from '../parts/focus.ts'
import { JobOpen } from '../frame/job.tsx'
import { dateOf, frequent, LibraryDay, localDay, useToday } from '../parts/library-day.tsx'
import { LibraryBin, useBin } from '../parts/library-bin.tsx'
import { SavedLetter, letterCommand } from '../parts/saved-letter.tsx'
import { LibraryMonth } from '../parts/library-month.tsx'
import { LibraryPeople } from '../parts/library-people.tsx'
import { kinds, savedEntries, type Records } from '../parts/saved.tsx'
import { Envelope, LetterTools } from '../frame/letter-paper.tsx'
import { whatIsWrong } from '../parts/thing.tsx'
import { dayOf, timeOf } from '../parts/when.ts'
import { Back, type From } from './back.tsx'
import { MadeOpen } from './made.tsx'
import { KeptTalkOpen } from './kept-talk.tsx'
import { SharedOpen } from './shared.tsx'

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
  const { path } = use(MovingContext)
  const {
    inside: [id, shows],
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
    <MovingContext
      value={{
        path,
        go: (next, replace) =>
          go(
            id && next === path ? '/library' : next,
            replace ?? Boolean(id && (next === '/library' || next.startsWith('/library/'))),
          ),
      }}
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
    </MovingContext>
  )
}

const besideInEm = 50
const searchHint = 'What are you looking for?'
const cleanQuery = (words: string) => words.trim().replace(/[.!?]+$/, '')
function Filter({
  label,
  value,
  choices,
  choose,
}: {
  label: string
  value: string
  choices: string[]
  choose: (next: string) => void
}) {
  return (
    <label className="library-filter">
      <span>{value || label}</span>
      <ChevronDown size={14} aria-hidden />
      <select aria-label={label} value={value} onChange={(e) => choose(e.target.value)}>
        <option value="">{label}</option>
        {choices.map((one) => (
          <option key={one}>{one}</option>
        ))}
      </select>
    </label>
  )
}

const recentWeeks = 4
const daysPerWeek = 7
function libraryIndex(records: Records, up: boolean, today: Date) {
  const entries = savedEntries(records)
  const all = entries.filter((entry) => Boolean(entry.later) === up).map((entry) => ({ ...entry, ...entry.search() }))
  if (up) all.reverse()
  const clocks = records.data.things.filter(isKind('timer')),
    timers = up ? clocks : []
  // People are search terms. Only the server can associate two receipts.
  const since = localDay(today, -recentWeeks * daysPerWeek)
  const people = [...new Set([...frequent(all.filter((entry) => Date.parse(entry.at) >= since)), ...frequent(all)])]
  return { all, timers, people, empty: !entries.length && !clocks.length }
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
  const { all, timers, people, empty } = useMemo(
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
  const running = timers.filter(
    (item) => !person && words.every((word) => ('timer ' + item.words).toLocaleLowerCase().includes(word)),
  )
  return (
    <>
      <h1 className="sr">Library</h1>
      <div className="library-top">
        <div className="library-tabs" role="group" aria-label="Library">
          <button type="button" aria-pressed={!up} onClick={() => change(false)}>
            So far
          </button>
          <button type="button" aria-pressed={up} onClick={() => change(true)}>
            Coming up
          </button>
        </div>
        <div className="library-search" role="search" hidden={first}>
          <button
            type="button"
            aria-label="Sign what you’re looking for"
            disabled={active}
            onClick={() =>
              sign({
                field,
                finds: true,
                ...(hasLetter && { command: letterCommand }),
                typeInstead: () => field.current?.focus(),
                says: searchHint,
                got: (query) => search(cleanQuery(query)),
              })
            }
          >
            <Hand size={21} aria-hidden />
          </button>
          <input
            type="search"
            ref={field}
            value={text}
            aria-label={searchHint}
            placeholder={searchHint}
            autoComplete="off"
            enterKeyHint="search"
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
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
          />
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
        </div>
      </div>
      <div ref={list} className="library-days" key={up ? 'later' : 'past'}>
        {dates.size > 0 && <LibraryMonth calendar={calendar} today={today} days={dates} list={list} root={root} />}
        {!up && (all.length > 0 || filtered) && (
          <div className="library-filters">
            {(people.length > 0 || person) && (
              <LibraryPeople names={people} selected={person} choose={who} root={root} />
            )}
            <Filter
              label="Everything"
              value={kind}
              choices={kinds.filter((k) => k === kind || all.some((one) => one.kind === k))}
              choose={filter}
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
        {running.length > 0 && <TimerList things={running} />}
        {first && <FirstLibrary upcoming={up} />}
        {!first && !loading && !fault && !found.length && !running.length && (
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
const isLong = (words: string) => words.length > BIG_UNTIL || words.includes('\n')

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

function Opened({ thing, from }: { thing: Of<'note'>; from: From }) {
  const { go } = useWhere()
  const note = useNote()
  const save = useSave()
  const client = useQueryClient()
  const { tidy } = useWays()
  const [tidying, setTidying] = useState(false)
  const [changing, setChanging] = useState<{ words: string; saw: string[] }>()
  const { id, kind, words, body, madeAt, saw } = thing,
    { went } = body,
    draft = isDraft(thing)
  /** Kept here either way. A note only when it isn't on the server yet. */
  const send = (change: Change) => save(change).catch((error) => note(notYet(error)))
  const remove = () => {
    const gone = changeOf({ id, saw, kind, words: '', body, madeAt, gone: true })
    void send(gone)
    go(`/${from}`)
    note({ words: 'Deleted', undo: () => void send(nextOf(gone, { words, body, gone: false })) })
  }
  const { signed, language, english } = body,
    out = useSendOut(asChange(thing), (next) => void send(next)),
    canPutIn = useCanPutIn(),
    isStill = changing === undefined
  // "Shorter" is about this one now, also when it's from last week.
  useEffect(() => {
    if (draft) theLast.is(id)
  }, [draft, id])
  /** What nobody told Kakite is open in it. In another language it's asked in English, and written there anew. */
  const gaps = draft && isStill ? gapsIn({ words: english ?? words }) : [],
    [gap] = gaps,
    [isVoice, setIsVoice] = useState(false),
    showsVoice = isVoice && draft && isStill && !gap,
    [isFilling, setIsFilling] = useState(false)
  const fill = async (to: string, says: string) => {
    if (!language) return swap(to, body, says)
    setIsFilling(true)
    try {
      const written = await writeIt(client, to, { tidy: 'little', language })
      swap(written.words, { ...body, english: written.english ?? to }, says)
    } catch (error) {
      note({ words: asFault(error).says })
    }
    setIsFilling(false)
  }
  useSaysHow(draft && isStill && !gap)
  useInFront(
    draft && isStill
      ? {
          seen: JSON.stringify([id, saw]),
          said(what) {
            if (what === 'hold') return undefined
            if (what === 'send' && gap) return saysOpen(gap)
            if (what === 'send' && !sendsVoice(id)) void out.send()
            if (what === 'drop') remove()
            return what === 'back' ? 'Nothing went out. It waits on Home.' : ''
          },
          ...(gap && {
            heard: (said: string) => {
              const to = saidToGap(english ?? words, gap, said)
              if (!to?.words) return to?.says
              void fill(to.words, to.says)
              return ''
            },
          }),
        }
      : undefined,
  )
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
    if (now && now !== words) {
      const { went: _, english: __, ...rest } = body
      void send(changeOf({ id, saw: changing?.saw ?? saw, kind, words: now, body: rest, madeAt, gone: false }))
    }
    setChanging(undefined)
  }

  return (
    <>
      {from === 'library' && <Back to={from} />}
      <article className={draft ? 'one letter' : 'one'} data-lit={draft && isStill ? '' : undefined}>
        <Envelope
          to={body.to}
          status={
            whatIsWrong(thing) ??
            (went
              ? howItWent(went)
              : draft
                ? `Not sent yet. Written ${dayOf(madeAt).toLowerCase()} at ${timeOf(madeAt)}`
                : `${dayOf(madeAt)} at ${timeOf(madeAt)}`)
          }
        />
        {changing === undefined ? (
          <h1 className="words" data-long={isLong(words) ? '' : undefined} lang={language} dir="auto">
            <WithGaps words={words} gaps={draft ? gapsIn({ words }) : []} />
          </h1>
        ) : (
          <textarea
            className="words"
            data-long={isLong(words) ? '' : undefined}
            aria-label="Change it"
            value={changing.words}
            ref={typeHere}
            onChange={(typed) => setChanging({ ...changing, words: typed.target.value })}
            onKeyDown={(press) => {
              if (press.key === 'Escape') setChanging(undefined)
              if (press.key === 'Enter' && (press.metaKey || press.ctrlKey)) keep()
            }}
          />
        )}
        {gap && (
          <AsksGap words={english ?? words} gaps={gaps} busy={isFilling} put={(to, says) => void fill(to, says)} />
        )}
        {showsVoice && !out.asks && (
          <div className="says-so voiced">
            <Voiced
              note={asChange(thing)}
              out={out}
              words={() => {
                setIsVoice(false)
                if (cannotSay(thing)) void out.send()
              }}
            />
          </div>
        )}
        {!showsVoice && out.is === 'press' && (
          <p className="soft asks-you">Press Send, and pick the app. That needs your finger.</p>
        )}
        {out.placement && <p className="soft asks-you">{out.placement}</p>}
        {went?.how === 'given' && isStill && (
          <p className="soft asks-you">Press Send in that app, if you haven’t yet.</p>
        )}
        {out.asks && isStill ? (
          <>
            <p className="soft asks-you">{out.asks.says}</p>
            <div className="gap">
              <Button onClick={out.asks.yes}>Yes</Button>
              <Button look="plain" onClick={out.notYet}>
                Not yet
              </Button>
            </div>
          </>
        ) : (
          !showsVoice && (
            <div className="gap">
              {changing === undefined ? (
                <LetterTools
                  remove={remove}
                  main={
                    <>
                      {canPutIn && draft && !gap && <Button onClick={() => void out.putIn()}>Put it in the box</Button>}
                      {draft && !gap && (
                        <Button look={canPutIn ? 'plain' : 'main'} onClick={() => void out.send()}>
                          <Send size={19} aria-hidden />
                          {hasShare() ? 'Send' : 'Email it'}
                        </Button>
                      )}
                      {!gap && (
                        <Copy className="btn plain" words={words} {...(draft && { did: () => out.went('copied') })} />
                      )}
                      {!went && (
                        <Button look="plain" aria-label="Change it" onClick={() => setChanging({ words, saw })}>
                          <Pencil size={19} aria-hidden />
                        </Button>
                      )}
                    </>
                  }
                >
                  <SignIt words={english ?? words} isOnPage />
                  {draft && !gap && (
                    <Button look="plain" onClick={() => setIsVoice(true)}>
                      As a voice message
                    </Button>
                  )}
                  {went && body.to !== undefined && (
                    <Button look="plain" onClick={() => void send(asDraft(asChange(thing)))}>
                      It still waits
                    </Button>
                  )}
                  {!draft && !went && hasShare() && (
                    <Button look="plain" onClick={() => void out.send()}>
                      Send
                    </Button>
                  )}
                  {!went && !signed && !language && !body.offered && (
                    <Button look="plain" busy={tidying} onClick={() => void tidyIt()}>
                      Tidy it
                    </Button>
                  )}
                </LetterTools>
              ) : (
                <>
                  <Button onClick={keep}>Keep this</Button>
                  <Button look="plain" onClick={() => setChanging(undefined)}>
                    Cancel
                  </Button>
                </>
              )}
            </div>
          )
        )}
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
            {!went && (
              <Button look="plain" onClick={() => swap(signed, {}, 'Back to your own words')}>
                Go back to this
              </Button>
            )}
          </div>
        )}
      </article>
    </>
  )
}
