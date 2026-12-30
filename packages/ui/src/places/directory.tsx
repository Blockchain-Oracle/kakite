import { FIRST_APPS, isOwn, type App, type Offered } from '@kakite/core/apps'
import { addressOf } from '@kakite/core/places'
import type { KeyNow } from '@kakite/core/device'
import { Hand, Plus, Search, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { exampleFor, onPaper, questionFor, usable } from '../data/app-examples.ts'
import { nameOf, useAppPages } from '../data/apps.ts'
import { useWays } from '../data/me.ts'
import { device } from '../data/this-device.ts'
import { BY_ADDRESS, CONNECT } from '../frame/connect.tsx'
import { useDesk } from '../frame/desk.tsx'
import { useShape } from '../frame/shape-context.ts'
import { Accounts, groupOf } from './app-panel.tsx'
import { Go, useWhere } from '../frame/where.tsx'
import { Loading } from '../parts/empty.tsx'
import { AppMark } from '../parts/app-mark.tsx'

const dayOne = ['gmail', 'googlecalendar', 'slack', 'notion', 'googledrive']
const featured = dayOne.map(slug => FIRST_APPS.find(app => app.app === slug)!)
const frequent = ['zoom', 'googledrive', 'outlook', 'microsoft_teams', 'googledocs', 'canva', 'dropbox', 'trello', 'youtube']
const inOrder = [...new Set([...frequent, ...FIRST_APPS.map(item => item.app)])].flatMap(slug => FIRST_APPS.filter(candidate => candidate.app === slug))
const shortName = new Map([['googlecalendar', 'Calendar'], ['googledrive', 'Drive'], ['googledocs', 'Docs'], ['microsoft_teams', 'Teams']])
const moreCount = 8, settleMs = 330
type Item = { app: string; name: string; connected?: App; accounts?: App[] }
const first = featured.map(({ app, name }): Item => ({ app, name }))
const linked = (app: App): Item => ({ app: app.app, name: nameOf(app), connected: app })
const idOf = (item: Item) => item.connected?.id ?? item.app
function Tile({ item }: { item: Item }) {
  const { app, name, connected } = item
  return <><AppMark app={connected && isOwn(connected) ? undefined : app} name={name} /><span>{item.accounts && item.accounts.length > 1 ? shortName.get(app) ?? connected?.name : connected?.called ? name : shortName.get(app) ?? name}</span>{item.accounts && item.accounts.length > 1 && <small>{item.accounts.length} accounts</small>}</>
}

function Tiles({ choices }: { choices: Offered[] }) {
  return <div className="app-tiles">{choices.map(item => <Go key={item.app} to={['apps', CONNECT, item.app]}>
    <Tile item={item} />
    {item.how !== 'page' && <small>{item.how === 'key' ? 'Key needed' : 'Unavailable'}</small>}
  </Go>)}</div>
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
  const { data, isFetching, error, isPaused, hasNextPage, fetchNextPage, refetch, isFetchNextPageError } = useAppPages(query, !waiting)
  const matches = (name?: string) => name?.toLowerCase().includes(search)
  const mine = apps.filter(a => a.stands !== 'off' && [a.name, a.called, a.host, a.who].some(matches))
  const suggestions = new Map(FIRST_APPS.filter(item => matches(item.name)).map(item => [item.app, item]))
  if (!waiting) for (const page of data?.pages ?? []) for (const item of page.apps) suggestions.set(item.app, item)
  for (const app of mine) suggestions.delete(app.app)
  const loading = waiting || isFetching
  return <>
    {mine.length > 0 && <><h2>Your apps</h2><div className="app-tiles">{mine.map(app => <Go key={app.id} to={['apps', app.id]}><Tile item={linked(app)} /></Go>)}</div></>}
    <h2>{search ? 'Search results' : 'All apps'}</h2>
    <Tiles choices={[...suggestions.values()]} />
    <div className="app-more" role="status">
      {loading ? 'Looking for apps…' : error || isPaused ? <>I couldn’t load the rest. <button onClick={() => void (isFetchNextPageError ? fetchNextPage() : refetch())}>Try again</button></>
        : hasNextPage ? <button onClick={() => void fetchNextPage()}>Show more apps</button>
        : !suggestions.size && !mine.length ? 'I couldn’t find that app.' : null}
      <Go to={['apps', CONNECT, BY_ADDRESS]}><Plus size={18} aria-hidden />Add by address</Go>
    </div>
  </>
}

function Shortcut({ canTry }: { canTry: boolean }) {
  const [current, update] = useState<KeyNow>()
  const { start, active, type, endPreview } = useDesk()
  const blocked = active && !endPreview
  const web = device().app === 'web'
  const mac = typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac')
  const windows = typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows')
  const shortcut = windows ? 'KeyK' : 'Space'
  useEffect(() => {
    const { key } = device()
    if (!key) return
    let fresh = true
    void key.now().then(value => { if (fresh) update(value) })
    const stop = key.hear(value => { fresh = false; update(value) })
    return () => { fresh = false; stop() }
  }, [])
  useEffect(() => {
    if (!web || blocked) return
    const pressed = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.shiftKey || !event.altKey || event.code !== shortcut) return
      if (document.querySelector('[role="dialog"]') || (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]'))) return
      event.preventDefault()
      if (endPreview) endPreview()
      else start()
    }
    window.addEventListener('keydown', pressed)
    return () => window.removeEventListener('keydown', pressed)
  }, [blocked, endPreview, shortcut, start, web])
  const keys = web ? [mac ? '⌥' : 'Alt', windows ? 'K' : 'Space'] : current?.also ? undefined : current?.says
  return <>
    <button className="app-key" aria-label={endPreview ? 'Close camera' : 'Sign'} aria-keyshortcuts={web ? windows ? 'Alt+K' : 'Alt+Space' : undefined} disabled={blocked} onClick={endPreview ?? start}>
      {keys?.map(label => <kbd key={label}>{label}</kbd>)}
      <span hidden={!keys} className="key-help">{canTry ? 'and sign it, or' : 'and sign it'}</span>
      <span className="key-touch"><Hand size={18} aria-hidden />{endPreview ? 'Close camera' : 'Sign'}</span>
    </button>
    <button className="app-type" disabled={blocked} onClick={type}>Type a request</button>
  </>
}

export function TryExample({ app, disabled, before }: { app: App; disabled: boolean; before?: () => void }) {
  const { clear, active, endPreview } = useDesk()
  const blocked = disabled || (active && !endPreview)
  const { keep } = useShape()
  const example = exampleFor(app, useWays().apps)
  if (!example) return null
  const run = () => {
    if (blocked || !usable(app)) return
    endPreview?.()
    before?.()
    clear()
    void keep(example, { typed: true, example: { id: app.id, n: app.n } })
  }
  return <button className="do" onClick={run} disabled={blocked}>Try it</button>
}

function Paper({ item, actionable, beside }: { item: Item; actionable: boolean; beside: boolean }) {
  const { connected, app, name } = item
  const defaults = useWays().apps
  const example = connected ? exampleFor(connected, defaults) : app === 'gmail' ? 'What’s new?' : questionFor(app)
  return <article className="app-paper">
    <div key={idOf(item)} className="app-topic">
      <p>{example ? onPaper(app, example) : name}</p>
      {connected ? <div className="app-try">
        <Shortcut canTry={!!example} />
        <TryExample app={connected} disabled={!actionable} />
      </div> : <div className="app-try">
        <Go className="do" to={['apps', CONNECT, app]}>Connect {name}</Go>
      </div>}
    </div>
    {connected && !beside && <div className="app-links">
      <span>✓ <Accounts app={connected} accounts={item.accounts ?? [connected]} /></span>
      <Go to={['apps', connected.id, 'history']}>What I did</Go>
      <Go to={['apps', connected.id]}>What I may do</Go>
      <Go to={['apps', connected.id, 'disconnect']}>Disconnect</Go>
    </div>}
    {!connected && <div className="app-invoke">{app === 'gmail' || app.startsWith('google') ? 'Google' : name} asks you to sign in, on its own page.</div>}
  </article>
}

// The pointer follows the selected tile even when navigation folds or
// the row wraps. Only the bottom row touches the paper.
function pointAt(button: HTMLButtonElement | null) {
  const row = button?.parentElement
  if (!row || !button) return
  const align = () => {
    const last = row.lastElementChild
    row.style.setProperty('--point', (button.offsetLeft + button.offsetWidth / 2) + 'px')
    row.toggleAttribute('data-tail', !(last instanceof HTMLElement) || last.offsetTop === button.offsetTop)
  }
  const watch = new ResizeObserver(align)
  watch.observe(row)
  watch.observe(button)
  align()
  return () => watch.disconnect()
}

export function AppShelf({ apps, loading, stale, children }: { apps: App[]; loading: boolean; stale: boolean; children: ReactNode }) {
  const [search, change] = useState('')
  const [all, browse] = useState(false)
  const [id, choose] = useState<string>()
  const query = search.trim().toLowerCase()
  const showAll = all || Boolean(query)
  const { inside: [open, section], go } = useWhere()
  const beside = apps.some(app => app.id === open)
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
  const chosen = beside ? open : id
  const list = [...groups.values()].map(accounts => {
    const current = accounts.find(app => app.id === chosen) ?? accounts[0]!
    return { ...linked(current), accounts }
  })
  const items: Item[] = list.length ? list : first
  const item = items.find(one => idOf(one) === chosen) ?? items[0]!
  const pick = (one: Item) => {
    choose(idOf(one))
    if (one.connected) go(addressOf('apps', one.connected.id, beside && section === 'permissions' ? 'permissions' : 'history'), beside)
  }
  const more = inOrder.filter(candidate => !items.some(one => candidate.app === one.app)).slice(0, moreCount)
  const field = useRef<HTMLInputElement>(null)
  const { sign } = useShape()
  const { active } = useDesk()
  const switchTo = (everything: boolean) => { browse(everything); change('') }
  return <section className="app-shelf" aria-label="Apps">
    <div className="app-tabs">
      <button aria-pressed={!showAll} onClick={() => switchTo(false)}>{loading ? 'Connections' : list.length ? 'Connected' : apps.length ? 'Your apps' : 'Nothing connected yet'}</button>
      <button aria-pressed={showAll} onClick={() => switchTo(true)}>All apps</button>
      <div className="app-search">
        <Search size={20} aria-hidden />
        <input ref={field} type="text" value={search} placeholder="Search apps" aria-label="Search apps" autoComplete="off"
          onChange={e => change(e.target.value)} onKeyDown={event => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.preventDefault(); if (search) change(''); else browse(false) }
          }} />
        {search && <button aria-label="Clear search" onClick={() => { change(''); field.current?.focus() }}><X size={18} aria-hidden /></button>}
        <button aria-label="Sign an app name" disabled={active} onClick={() => sign({ typeInstead: () => field.current?.focus(), says: 'Which app?', got: name => change(name.trim().replace(/[.!?]+$/, '')) })}><Hand size={19} aria-hidden /></button>
      </div>
    </div>
    {showAll ? <Directory search={query} apps={apps} /> : loading ? <Loading /> : <>
      {children}
      <div className="app-row" role="group" aria-label={list.length ? 'Your connections' : 'Apps to connect'}>
        {items.map(one => <button key={idOf(one)} ref={one === item ? pointAt : undefined} aria-pressed={one === item} onClick={() => pick(one)} aria-label={one.accounts && one.accounts.length > 1 ? one.name + ', ' + one.accounts.length + ' accounts' : undefined}><Tile item={one} /></button>)}
      </div>
      <Paper item={item} actionable={!stale} beside={beside} />
      <div className="more-apps"><h2>{list.length ? 'Connect more' : 'Or one of these'}</h2><button onClick={() => switchTo(true)}>All apps</button></div>
      <Tiles choices={more} />
      {device().app === 'web' && <p className="app-description">For WhatsApp and Messages, I write it and you paste it there.</p>}
    </>}
  </section>
}
