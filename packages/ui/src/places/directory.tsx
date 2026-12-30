import { FIRST_APPS, isOwn, type App, type Offered } from '@kakite/core/apps'
import type { KeyNow } from '@kakite/core/device'
import { Hand, Plus, Search, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { exampleFor, questionFor, usable } from '../data/app-examples.ts'
import { nameOf, useAppPages } from '../data/apps.ts'
import { useWays } from '../data/me.ts'
import { device } from '../data/this-device.ts'
import { BY_ADDRESS, CONNECT } from '../frame/connect.tsx'
import { useDesk } from '../frame/desk.tsx'
import { useShape } from '../frame/shape-context.ts'
import { Go } from '../frame/where.tsx'
import { Loading } from '../parts/empty.tsx'
import { AppMark } from '../parts/app-mark.tsx'

const dayOne = ['gmail', 'googlecalendar', 'slack', 'notion', 'googledrive']
const featured = dayOne.map(slug => FIRST_APPS.find(app => app.app === slug)!)
const frequent = ['zoom', 'googledrive', 'outlook', 'microsoft_teams', 'googledocs', 'canva', 'dropbox', 'trello', 'youtube']
const inOrder = [...new Set([...frequent, ...FIRST_APPS.map(item => item.app)])].flatMap(slug => FIRST_APPS.filter(candidate => candidate.app === slug))
const shortName = new Map([['googlecalendar', 'Calendar'], ['googledrive', 'Drive'], ['googledocs', 'Docs'], ['microsoft_teams', 'Teams']])
const moreCount = 8, settleMs = 330
type Item = { app: string; name: string; connected?: App }
const first = featured.map(({ app, name }): Item => ({ app, name }))
const linked = (app: App): Item => ({ app: app.app, name: nameOf(app), connected: app })
const idOf = (item: Item) => item.connected?.id ?? item.app
function Tile({ item }: { item: Item }) {
  const { app, name, connected } = item
  return <><AppMark app={connected && isOwn(connected) ? undefined : app} name={name} /><span>{connected?.called ? name : shortName.get(app) ?? name}</span></>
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

function Shortcut() {
  const [current, update] = useState<KeyNow>()
  useEffect(() => {
    const { key } = device()
    if (!key) return
    let fresh = true
    void key.now().then(value => { if (fresh) update(value) })
    const stop = key.hear(value => { fresh = false; update(value) })
    return () => { fresh = false; stop() }
  }, [])
  if (!current || current.also) return null
  return <span>{current.says.map(label => <kbd key={label}>{label}</kbd>)} and sign it, or</span>
}

function Paper({ item, actionable }: { item: Item; actionable: boolean }) {
  const { connected, app, name } = item
  const defaults = useWays().apps
  const { start, type, clear, active } = useDesk()
  const { keep } = useShape()
  const example = connected ? exampleFor(connected, defaults) : app === 'gmail' ? 'What’s new?' : questionFor(app)
  const run = () => {
    if (!example || !actionable || !connected || !usable(connected) || active) return
    clear()
    const account = connected.called ?? connected.who
    void keep(account ? example + ' Use my ' + connected.name + ' account (' + account + ').' : example, { typed: true, example: true })
  }
  return <article className="app-paper">
    <div key={idOf(item)} className="app-topic">
      <p>{example ?? name}</p>
      {connected ? <div className="app-try">
        <button disabled={active} onClick={start}><Hand size={18} aria-hidden />Sign</button>
        <button disabled={active} onClick={type}>Type a request</button>
        {example && <Shortcut />}
        {example && <button className="do" onClick={run} disabled={!actionable || active}>Try it</button>}
      </div> : <div className="app-try">
        <Go className="do" to={['apps', CONNECT, app]}>Connect {name}</Go>
      </div>}
    </div>
    {connected && <div className="app-links">
      <span>✓ {connected.who ?? connected.host ?? name}</span>
      <Go to={['apps', connected.id, 'history']}>What I did</Go>
      <Go to={['apps', connected.id]}>What I may do</Go>
      <Go to={['apps', connected.id, 'disconnect']}>Disconnect</Go>
    </div>}
    {!connected && <div className="app-invoke">{app === 'gmail' || app.startsWith('google') ? 'Google' : name} asks you to sign in, on its own page.</div>}
  </article>
}

export function AppShelf({ apps, loading, stale, children }: { apps: App[]; loading: boolean; stale: boolean; children: ReactNode }) {
  const [search, change] = useState('')
  const [all, browse] = useState(false)
  const [id, choose] = useState<string>()
  const query = search.trim().toLowerCase()
  const showAll = all || Boolean(query)
  const list = apps.filter(usable).map(linked)
  const items = list.length ? list : first
  const item = items.find(one => idOf(one) === id) ?? items[0]!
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
        {items.map(one => <button key={idOf(one)} aria-pressed={one === item} onClick={() => choose(idOf(one))}><Tile item={one} /></button>)}
      </div>
      <Paper item={item} actionable={!stale} />
      <div className="more-apps"><h2>{list.length ? 'Connect more' : 'Or one of these'}</h2><button onClick={() => switchTo(true)}>All apps</button></div>
      <Tiles choices={more} />
      {device().app === 'web' && <p className="app-description">For WhatsApp and Messages, I write it and you paste it there.</p>}
    </>}
  </section>
}
