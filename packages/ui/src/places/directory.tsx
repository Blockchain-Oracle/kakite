import { FIRST_APPS, isOwn, type App, type Offered } from '@kakite/core/apps'
import { addressOf } from '@kakite/core/places'
import type { KeyNow } from '@kakite/core/device'
import { Hand, Plus, Search, X } from 'lucide-react'
import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent as KeyPress,
} from 'react'
import { exampleFor, onPaper, questionFor, usable } from '../data/app-examples.ts'
import { nameOf, useAppPages } from '../data/apps.ts'
import { useNote } from '../frame/note.tsx'
import { useThings } from '../data/things.ts'
import { useWays } from '../data/me.ts'
import { device } from '../data/this-device.ts'
import { BY_ADDRESS, CONNECT } from '../frame/connect.tsx'
import { useDesk } from '../frame/desk.tsx'
import { USUAL, useShape } from '../frame/shape-context.ts'
import { Accounts, groupOf } from './app-panel.tsx'
import { Go, useWhere } from '../frame/where.tsx'
import { Loading } from '../parts/empty.tsx'
import { AppMark } from '../parts/app-mark.tsx'

const dayOne = ['gmail', 'googlecalendar', 'slack', 'notion', 'googledrive']
const featured = dayOne.map((slug) => FIRST_APPS.find((app) => app.app === slug)!)
const frequent = [
  'zoom',
  'googledrive',
  'outlook',
  'microsoft_teams',
  'googledocs',
  'canva',
  'dropbox',
  'trello',
  'youtube',
]
const inOrder = [...new Set([...frequent, ...FIRST_APPS.map((item) => item.app)])].flatMap((slug) =>
  FIRST_APPS.filter((candidate) => candidate.app === slug),
)
const shortName = new Map([
  ['googlecalendar', 'Calendar'],
  ['googledrive', 'Drive'],
  ['googledocs', 'Docs'],
  ['microsoft_teams', 'Teams'],
])
const moreCount = 8,
  settleMs = 330
type Item = { app: string; name: string; connected?: App; accounts?: App[] }
const first = featured.map(({ app, name }): Item => ({ app, name }))
const linked = (app: App): Item => ({ app: app.app, name: nameOf(app), connected: app })
const idOf = (item: Item) => item.connected?.id ?? item.app
function Tile({ item }: { item: Item }) {
  const { app, name, connected } = item
  return (
    <>
      <AppMark app={connected && isOwn(connected) ? undefined : app} name={name} />
      <span>
        {item.accounts && item.accounts.length > 1
          ? (shortName.get(app) ?? connected?.name)
          : connected?.called
            ? name
            : (shortName.get(app) ?? name)}
      </span>
      {item.accounts && item.accounts.length > 1 && <small>{item.accounts.length} accounts</small>}
    </>
  )
}

function Tiles({ choices }: { choices: Offered[] }) {
  return (
    <div className="app-tiles">
      {choices.map((item) => (
        <Go key={item.app} to={['apps', CONNECT, item.app]}>
          <Tile item={item} />
          {item.how !== 'page' && <small>{item.how === 'key' ? 'Key needed' : 'Unavailable'}</small>}
        </Go>
      ))}
    </div>
  )
}

function Directory({ search, apps }: { search: string; apps: App[] }) {
  const [settled, change] = useState('')
  const query = search ? settled : ''
  useEffect(() => {
    if (!search) return
    const timer = setTimeout(() => change(search), settleMs)
    return () => clearTimeout(timer)
  }, [search])
  const waiting = search !== query
  const { data, isFetching, error, isPaused, hasNextPage, fetchNextPage, refetch, isFetchNextPageError } = useAppPages(
    query,
    !waiting,
  )
  const matches = (name?: string) => name?.toLowerCase().includes(search)
  const mine = apps.filter((a) => a.stands !== 'off' && [a.name, a.called, a.host, a.who].some(matches))
  const suggestions = new Map(FIRST_APPS.filter((item) => matches(item.name)).map((item) => [item.app, item]))
  if (!waiting) for (const page of data?.pages ?? []) for (const item of page.apps) suggestions.set(item.app, item)
  for (const app of mine) suggestions.delete(app.app)
  const loading = waiting || isFetching
  return (
    <>
      {mine.length > 0 && (
        <>
          <h2>Your apps</h2>
          <div className="app-tiles">
            {mine.map((app) => (
              <Go key={app.id} to={['apps', app.id]}>
                <Tile item={linked(app)} />
              </Go>
            ))}
          </div>
        </>
      )}
      <h2>{search ? 'Search results' : 'All apps'}</h2>
      <Tiles choices={[...suggestions.values()]} />
      <div className="app-more" role="status">
        {loading ? (
          'Looking for apps…'
        ) : error || isPaused ? (
          <>
            I couldn’t load the rest.{' '}
            <button onClick={() => void (isFetchNextPageError ? fetchNextPage() : refetch())}>Try again</button>
          </>
        ) : hasNextPage ? (
          <button onClick={() => void fetchNextPage()}>Show more apps</button>
        ) : !suggestions.size && !mine.length ? (
          'I couldn’t find that app.'
        ) : null}
        <Go to={['apps', CONNECT, BY_ADDRESS]}>
          <Plus size={18} aria-hidden />
          Add by address
        </Go>
      </div>
    </>
  )
}

function Shortcut({ canTry }: { canTry: boolean }) {
  const [current, update] = useState<KeyNow>()
  const { start, active, type, endPreview } = useDesk()
  const blocked = active && !endPreview
  const web = device().app === 'web'
  const mac = typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac')
  const windows = typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows')
  useEffect(() => {
    const { key } = device()
    if (!key) return
    let fresh = true
    void key.now().then((value) => {
      if (fresh) update(value)
    })
    const stop = key.hear((value) => {
      fresh = false
      update(value)
    })
    return () => {
      fresh = false
      stop()
    }
  }, [])
  const keys = web ? [mac ? '⌥' : 'Alt', windows ? 'K' : 'Space'] : current?.also ? undefined : current?.says
  return (
    <>
      <button
        className="app-key"
        aria-label={endPreview ? 'Close camera' : 'Sign'}
        aria-keyshortcuts={web ? (windows ? 'Alt+K' : 'Alt+Space') : undefined}
        disabled={blocked}
        onClick={endPreview ?? start}
      >
        {keys?.map((label) => (
          <kbd key={label}>{label}</kbd>
        ))}
        <span hidden={!keys} className="key-help">
          {canTry ? 'and sign it, or' : 'and sign it'}
        </span>
        <span className="key-touch">
          <Hand size={18} aria-hidden />
          {endPreview ? 'Close camera' : 'Sign'}
        </span>
      </button>
      <button className="app-type" disabled={blocked} onClick={type}>
        Type a request
      </button>
    </>
  )
}

const TryFrom = createContext<((app: App) => void) | null>(null)

// A fast answer can arrive before a panel closes. Start it on the shelf,
// where it will be read. A queued click pins the original account version.
export function AppExamples({ children }: { children: ReactNode }) {
  const {
    inside: [panel],
    go,
  } = useWhere()
  const { apps, stale, fault } = useThings()
  const { active, endPreview, clear } = useDesk()
  const { keep } = useShape(),
    defaults = useWays().apps,
    tell = useNote()
  const queued = useRef<{ id: string; n: number; panel: string }>(null)
  const run = ({ id, n }: Pick<App, 'id' | 'n'>) => {
    const app = apps.find((item) => item.id === id && item.n === n)
    const words = app && exampleFor(app, defaults)
    if (!words || fault || stale || (active && !endPreview)) {
      tell({ words: 'Check the connection and try again.' })
      return
    }
    if (device().app !== 'web') endPreview?.()
    clear()
    void keep(words, { typed: true, example: { id, n } })
  }
  const afterClose = useEffectEvent(run)
  useEffect(() => {
    const pending = queued.current
    if (!pending || pending.panel === panel) return
    queued.current = null
    if (!panel) afterClose(pending)
  }, [panel])
  const choose = (app: App) => {
    if (!panel) return run(app)
    queued.current = { id: app.id, n: app.n, panel }
    go('/apps', true)
  }
  return <TryFrom value={choose}>{children}</TryFrom>
}

export function TryExample({ app, disabled }: { app: App; disabled: boolean }) {
  const { active, endPreview } = useDesk()
  const choose = use(TryFrom)
  if (!exampleFor(app, useWays().apps) || !choose) return null
  return (
    <button className="do" onClick={() => choose(app)} disabled={disabled || (active && !endPreview)}>
      Try it
    </button>
  )
}

function Paper({ item, actionable, beside }: { item: Item; actionable: boolean; beside: boolean }) {
  const { connected, app, name } = item
  const defaults = useWays().apps
  const example = connected ? exampleFor(connected, defaults) : app === 'gmail' ? 'What’s new?' : questionFor(app)
  return (
    <article className="app-paper">
      <div key={idOf(item)} className="app-topic">
        <p>{example ? onPaper(app, example) : name}</p>
        {connected ? (
          <div className="app-try">
            <Shortcut canTry={!!example && !beside} />
            {!beside && <TryExample app={connected} disabled={!actionable} />}
          </div>
        ) : (
          <div className="app-try">
            <Go className="do" to={['apps', CONNECT, app]}>
              Connect {name}
            </Go>
          </div>
        )}
      </div>
      {connected && !beside && (
        <div className="app-links">
          <span>
            ✓ <Accounts app={connected} accounts={item.accounts ?? [connected]} />
          </span>
          <Go to={['apps', connected.id, 'history']}>What I did</Go>
          <Go to={['apps', connected.id]}>What I may do</Go>
          <Go to={['apps', connected.id, 'disconnect']}>Disconnect</Go>
        </div>
      )}
      {!connected && (
        <div className="app-invoke">
          {app === 'gmail' || app.startsWith('google') ? 'Google' : name} asks you to sign in, on its own page.
        </div>
      )}
    </article>
  )
}

// The pointer follows the selected tile even when navigation folds or
// the row wraps. Only the bottom row touches the paper.
function pointAt(button: HTMLButtonElement | null) {
  const row = button?.parentElement
  if (!row || !button) return
  const align = () => {
    const last = row.lastElementChild
    row.style.setProperty('--point', button.offsetLeft + button.offsetWidth / 2 + 'px')
    row.toggleAttribute('data-tail', !(last instanceof HTMLElement) || last.offsetTop === button.offsetTop)
  }
  const watch = new ResizeObserver(align)
  watch.observe(row)
  watch.observe(button)
  align()
  return () => watch.disconnect()
}

// Measure the controls, not the result. Text size, a folded sidebar and
// a second pane can all change the free space without a window resize.
const minReplyWidth = 350,
  replyGap = 14
function roomForReply(tabs: HTMLDivElement | null) {
  const search = tabs?.lastElementChild,
    all = search?.previousElementSibling,
    pane = tabs?.closest('.app-list-pane')
  if (!tabs || !all || !search || !pane) return
  const style = document.documentElement.style
  const align = () => {
    const left = all.getBoundingClientRect().right,
      right = search.getBoundingClientRect().left
    const box = tabs.getBoundingClientRect()
    // The larger-type preference zooms the whole body, including the reply.
    const zoom = parseFloat(getComputedStyle(document.body).zoom) || 1
    const gap = (right - left) / zoom - replyGap * 2
    const below = gap < minReplyWidth
    style.setProperty('--answer-x', (below ? box.left + box.width / 2 : (left + right) / 2) / zoom + 'px')
    style.setProperty('--answer-room', (below ? box.width / zoom : gap) + 'px')
    style.setProperty('--answer-y', (below ? Math.max(0, box.bottom / zoom + replyGap) : 0) + 'px')
    style.setProperty('--answer-corner', below ? '24px' : '0px')
    style.setProperty('--answer-wing', below ? 'none' : 'block')
  }
  const watch = new ResizeObserver(align)
  for (const el of [tabs, ...tabs.children, pane, document.documentElement]) watch.observe(el)
  align()
  return () => {
    watch.disconnect()
    for (const key of ['x', 'room', 'y', 'corner', 'wing']) style.removeProperty('--answer-' + key)
  }
}

function moveBetweenApps(event: KeyPress<HTMLButtonElement>) {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
  const row = event.currentTarget.parentElement
  if (!row) return
  const buttons = Array.from(row.querySelectorAll('button'))
  const at = buttons.findIndex((button) => button === event.target)
  if (at < 0) return
  event.preventDefault()
  buttons[(at + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length]?.focus()
}

export function AppShelf({
  apps,
  loading,
  stale,
  children,
}: {
  apps: App[]
  loading: boolean
  stale: boolean
  children: ReactNode
}) {
  const [search, change] = useState('')
  const [all, browse] = useState(false)
  const [id, choose] = useState<string>()
  const [preview, suggest] = useState<string>()
  const query = search.trim().toLowerCase()
  const showAll = all || Boolean(query)
  const {
    inside: [open, section],
    go,
  } = useWhere()
  const beside = apps.some((app) => app.id === open)
  const groups = new Map<string, App[]>()
  for (const app of apps.filter(usable)) {
    const key = groupOf(app)
    const group = groups.get(key) ?? []
    group.push(app)
    groups.set(key, group)
  }
  // Closing the panel keeps the exact selection on the paper, including
  // switches made in the account dropdown or via browser navigation.
  if (beside && id !== open) choose(open)
  const firstConnection = groups.values().next().value?.[0]
  if (!loading && !beside && !id && firstConnection) choose(firstConnection.id)
  const chosen = beside ? open : (id ?? (firstConnection ? firstConnection.id : preview))
  const list = [...groups.values()].map((accounts) => {
    const current = accounts.find((app) => app.id === chosen) ?? accounts[0]!
    return { ...linked(current), accounts }
  })
  const items: Item[] = list.length ? list : first
  // Initial entry can suggest a connection. Losing the selected account
  // cannot select a different one, even another account of the same app.
  const item = chosen ? items.find((one) => idOf(one) === chosen && (!id || one.connected)) : items[0]
  const pick = (one: Item) => {
    choose(one.connected?.id)
    if (!one.connected) suggest(one.app)
    else
      go(addressOf('apps', one.connected.id, beside && section === 'permissions' ? 'permissions' : 'history'), beside)
  }
  const more = inOrder.filter((candidate) => !items.some((one) => candidate.app === one.app)).slice(0, moreCount)
  const field = useRef<HTMLInputElement>(null)
  const { sign, ask } = useShape()
  const findApp = {
    field,
    finds: true,
    typeInstead: () => field.current?.focus(),
    says: 'Which app?',
    got: (name: string) => change(name.trim().replace(/[.!?]+$/, '')),
  }
  useEffect(() => () => ask(USUAL), [ask])
  const { active } = useDesk()
  const switchTo = (everything: boolean) => {
    browse(everything)
    change('')
  }
  return (
    <section className="app-shelf" aria-label="Apps">
      <div className="app-tabs" ref={roomForReply}>
        <button aria-pressed={!showAll} onClick={() => switchTo(false)}>
          {loading ? 'Connections' : list.length ? 'Connected' : apps.length ? 'Your apps' : 'Nothing connected yet'}
        </button>
        <button aria-pressed={showAll} onClick={() => switchTo(true)}>
          All apps
        </button>
        <div className="app-search">
          <Search size={20} aria-hidden />
          <input
            ref={field}
            type="text"
            value={search}
            placeholder="Search apps"
            aria-label="Search apps"
            autoComplete="off"
            onFocus={() => ask({ says: findApp.says, search: findApp })}
            onBlur={() => ask(USUAL)}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                if (search) change('')
                else browse(false)
              }
            }}
          />
          {search && (
            <button
              aria-label="Clear search"
              onClick={() => {
                change('')
                field.current?.focus()
              }}
            >
              <X size={18} aria-hidden />
            </button>
          )}
          <button aria-label="Sign an app name" disabled={active} onClick={() => sign(findApp)}>
            <Hand size={19} aria-hidden />
          </button>
        </div>
      </div>
      {showAll ? (
        <Directory search={query} apps={apps} />
      ) : loading ? (
        <Loading />
      ) : (
        <>
          {children}
          <div className="app-row" role="group" aria-label={list.length ? 'Your connections' : 'Apps to connect'}>
            {items.map((one) => (
              <button
                key={idOf(one)}
                ref={one === item ? pointAt : undefined}
                onKeyDown={moveBetweenApps}
                aria-pressed={one === item}
                onClick={() => pick(one)}
                aria-label={
                  one.accounts && one.accounts.length > 1
                    ? one.name + ', ' + one.accounts.length + ' accounts'
                    : undefined
                }
              >
                <Tile item={one} />
              </button>
            ))}
          </div>
          {item ? (
            <Paper item={item} actionable={!stale} beside={beside} />
          ) : (
            <p role="status" className="app-description">
              That connection is unavailable. Choose an app above.
            </p>
          )}
          <div className="more-apps">
            <h2>{list.length ? 'Connect more' : 'Or one of these'}</h2>
            <button onClick={() => switchTo(true)}>All apps</button>
          </div>
          <Tiles choices={more} />
          {device().app === 'web' && (
            <p className="app-description">For WhatsApp and Messages, I write it and you paste it there.</p>
          )}
        </>
      )}
    </section>
  )
}
