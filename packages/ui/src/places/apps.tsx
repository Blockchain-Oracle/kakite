import { isOwn, needsThem, SORTS, type Allows, type App, type Does, type MayDo, type Sort } from '@kakite/core/apps'
import { isGoing } from '@kakite/core/cards'
import { asFault } from '@kakite/core/faults'
import { didOf } from '@kakite/core/jobs'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, LockKeyhole, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { goThere, nameOf, useToApps } from '../data/apps.ts'
import { exampleFor, usable } from '../data/app-examples.ts'
import { setWays, useWays } from '../data/me.ts'
import { useThings } from '../data/things.ts'
import { AddOne, BY_ADDRESS, Connect, CONNECT, plain } from '../frame/connect.tsx'
import { useNote } from '../frame/note.tsx'
import { Go, useWhere } from '../frame/where.tsx'
import { AppMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { Choice, Setting, SwitchSetting } from '../parts/settings.tsx'
import { Task } from '../parts/task.tsx'
import { dayOf, timeOf } from '../parts/when.ts'
import { AppShelf } from './directory.tsx'
import { AppBack } from './app-back.tsx'

const ALLOWS: [Allows, string][] = [['always', 'Always'], ['ask', 'Ask me'], ['never', 'Never']]
const WHAT: Record<Sort, string> = { reads: 'Look things up', mine: 'Make or change what’s only yours', others: 'Send, share or invite', gone: 'Delete for good' }

export function Apps() {
  const { inside: [what, app], go } = useWhere(), { apps, loading } = useThings()
  if (what === 'back') return <AppBack />
  const close = () => go('/apps'), one = apps.find(({ id }) => id === what)
  if (one) return <One key={one.id} app={one} section={app} />
  if (what && what !== CONNECT) return <><Back />{loading ? <Loading /> : <Empty title="This app isn’t connected any more." />}</>
  return <><All apps={apps} />{what === CONNECT && app && (app === BY_ADDRESS ? <AddOne close={close} /> : <Connect key={app} app={app} close={close} />)}</>
}

const Back = () => <header className="head"><Go className="back" to={['apps']}><ChevronLeft size={20} aria-hidden />Apps</Go></header>

/** What there is to say about it, under its name. */
const under = (app: App) => (app.stands === 'broken' ? `Signed you out ${since(app.stoodAt)}` : app.stands === 'off' ? 'Not connected any more' : needsThem(app) && !usable(app) ? 'Sign in again' : needsThem(app) ? `Signs you out on ${dayOf(app.ends!)}` : [app.called, app.who ?? app.host].filter(Boolean).join(', ') || 'Connected')
const since = (at: string) => { const day = dayOf(at); return ['Today', 'Yesterday'].includes(day) ? day.toLowerCase() : `on ${day}` }
const markOf = (app: Pick<App, 'app' | 'host'>) => (isOwn(app) ? undefined : app.app)
const again = (app: App): [string, string] => (isOwn(app) ? [app.id, ''] : [CONNECT, app.app])

function All({ apps }: { apps: App[] }) {
  const { loading, fault, stale, retry } = useThings(), ways = useWays(), client = useQueryClient(), tell = useNote()
  const broken = apps.filter(needsThem), off = apps.filter(({ stands }) => stands === 'off')
  const setMay = (sort: Sort, to: Allows) => void setWays(client, { apps: { ...ways.apps, [sort]: to } }).catch((error) => tell({ words: asFault(error).says }))
  if (fault) return <Empty title="I couldn’t load your apps."><button className="btn" onClick={() => void retry()}>Try again</button></Empty>
  return (
    <div className="app-room">
      <h1 className="sr">Apps</h1>
      {stale && <p role="status">These are your last saved connections. <button onClick={() => void retry()}>Try again</button></p>}
      <AppShelf apps={apps} stale={stale} loading={loading}>
        {broken.length > 0 && <div className="list">{broken.map(app => <Broke key={app.id} app={app} />)}</div>}
      </AppShelf>
      {off.length > 0 && <><h2 className="part">Not connected any more</h2><div className="list">{off.map((app) => <Line key={app.id} app={app} />)}</div></>}
      {apps.length > off.length && (
        <>
          <h2 className="part">What I may do in every app</h2>
          <div>
            {SORTS.map((sort) => <Setting key={sort} name={WHAT[sort]}><Choice name={WHAT[sort]} of={sort === 'gone' ? ALLOWS.slice(1) : ALLOWS} now={ways.apps[sort]} change={(to) => setMay(sort, to)} /></Setting>)}
            <Theirs />
          </div>
        </>
      )}
    </div>
  )
}
const Theirs = () => <Setting name="Money, passwords and codes" why="These are always yours. I open the right place, and you do it."><LockKeyhole className="theirs" size={20} aria-label="Always yours" /></Setting>

const Line = ({ app }: { app: App }) => <Go className="item" to={['apps', app.id]}><AppMark app={markOf(app)} name={app.name} /><span><b>{app.name}</b><small className="one-line">{under(app)}</small></span><ChevronRight size={20} aria-hidden /></Go>
const Broke = ({ app }: { app: App }) => (
  <div className="item broke">
    <AppMark app={markOf(app)} name={app.name} />
    <span><b>{nameOf(app)}</b><small>{under(app)}</small></span>
    <span className="end">{isOwn(app) ? <SignInAgain app={app} /> : <Go className="btn" to={['apps', ...again(app)]}>Sign in again</Go>}</span>
  </div>
)

/** An app they added has no sheet of its own: its page is all there is to it. */
function SignInAgain({ app }: { app: App }) {
  const { goes, busy } = useOwnAgain(app)
  return <Button busy={busy} onClick={goes}>Sign in again</Button>
}
function useOwnAgain(app: App) {
  const toApps = useToApps(), tell = useNote(), [busy, setBusy] = useState(false)
  const goes = async () => {
    setBusy(true)
    try {
      const { to, asks } = await toApps({ do: 'connect', id: app.id, app: app.app })
      if (to) goThere(to, app.id); else if (asks) tell({ words: 'It wants a new key. Take it off here, and add it again with the key.' }); else await toApps({ do: 'keep', id: app.id })
    } catch (error) { tell({ words: asFault(error).says }) }
    setBusy(false)
  }
  return { goes, busy }
}

/* ---------- one of them ---------- */

const MOST_DID = 12
function One({ app, section }: { app: App; section: string | undefined }) {
  const log = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (section === 'history') { log.current?.focus(); log.current?.scrollIntoView({ block: 'start' }) }
  }, [section])
  const { id, name, may, uses, does, called, stands } = app, { jobs, apps, cards } = useThings(), ways = useWays(), toApps = useToApps(), tell = useNote(), { go } = useWhere(), [leaves, setLeaves] = useState(section === 'disconnect' && stands !== 'off'), [names, setNames] = useState(false)
  const own = isOwn(app), { goes, busy } = useOwnAgain(app), act = (asked: Parameters<typeof toApps>[0]) => void toApps(asked).catch((error) => tell({ words: asFault(error).says })), now: MayDo = { ...ways.apps, ...may }
  const did = jobs.flatMap((job) => didOf(job).filter(({ at }) => at === id).map((step) => ({ ...step, job: job.id, when: job.stoodAt }))).slice(0, MOST_DID), hasTwin = apps.some((one) => one.app === app.app && one.id !== id), waits = cards.some((card) => card.app === name && (card.stands === 'waiting' || isGoing(card)))
  return (
    <>
      <Back />
      <article className="one app-page">
        <div className="who"><AppMark app={markOf(app)} name={name} /><span><b>{nameOf(app)}</b><small>{[app.who, app.host].filter(Boolean).join(', ') || under(app)}</small></span></div>
        {(stands !== 'works' || needsThem(app)) && (
          <div className="says-so"><p><b>{under(app)}.</b> {stands === 'off' ? 'What you allowed there is still here.' : usable(app) ? 'You can still use it until then.' : 'Until you sign in again, I can’t do anything there.'}</p><div className="gap">{own ? <button type="button" className="dark white" disabled={busy} onClick={() => void goes()}>Sign in again</button> : <Go className="dark white" to={['apps', ...again(app)]}>{stands === 'off' ? 'Connect it again' : 'Sign in again'}</Go>}</div></div>
        )}
        <h2 className="part">What I may do there</h2>
        <div>
          {SORTS.map((sort) => <Setting key={sort} name={WHAT[sort]}><Choice name={WHAT[sort]} of={sort === 'gone' || (own && sort !== 'reads') ? ALLOWS.slice(1) : ALLOWS} now={own && now[sort] === 'always' && sort !== 'reads' ? 'ask' : now[sort]} change={(to) => act({ do: 'set', id, may: { [sort]: to } })} /></Setting>)}
          <Theirs />
        </div>
        {own && <p className="tip">Nobody has checked this app. So I ask you before each thing, except what you mark below.</p>}
        {does && does.length > 0 && <ItCan does={does} trust={(on, which) => act({ do: 'trust', id, on, prints: which.map(({ print }) => print) })} />}
        {uses.length > 0 && <><h2 className="part">What you use it for</h2><ul className="list">{uses.map((use) => <li key={use} className="item bare"><span><b dir="auto">{use}</b></span><button type="button" className="away" aria-label={`Not for “${use}”`} onClick={() => act({ do: 'unuse', id, use })}><X size={20} aria-hidden /></button></li>)}</ul></>}
        <h2 className="part" ref={log} tabIndex={-1}>What I did there</h2>
        {did.length ? <div className="list">{did.map(({ id: step, says, job, when }) => <Go key={`${job} ${step}`} className="item bare" to={['library', job]}><span><b dir="auto">{says}</b></span><time dateTime={when}>{dayOf(when) === 'Today' ? timeOf(when) : dayOf(when)}</time></Go>)}</div> : <p className="tip">Nothing yet.{exampleFor(app, ways.apps) && <> You can sign “{exampleFor(app, ways.apps)}”</>}</p>}
        <div className="gap foot">
          {!own && stands === 'works' && <Go className="btn plain" to={['apps', CONNECT, app.app]}><Plus size={19} aria-hidden />Add a second account</Go>}
          {(hasTwin || called) && <Button look="plain" onClick={() => setNames(true)}>{called ? 'Change its name' : 'Give this one a name'}</Button>}
          <Button look="plain" onClick={() => setLeaves(true)}>{stands === 'off' ? 'Forget it' : 'Disconnect'}</Button>
        </div>
      </article>
      <Off app={app} open={leaves} waits={waits} close={() => setLeaves(false)} off={(forget) => { setLeaves(false)
        void toApps({ do: 'off', id, forget }).then(() => {
          tell({ words: stands === 'off' ? `I’ve forgotten ${name}` : `${name} is disconnected` })
          if (forget) go('/apps')
        }).catch(error => tell({ words: asFault(error).says })) }} />
      <Task title="What do you call this one?" open={names} close={() => setNames(false)}><Name now={called ?? ''} keep={(to) => { setNames(false); act({ do: 'set', id, called: to }) }} /></Task>
    </>
  )
}

const IN_SIGHT = 6, LOOKS = [['ask', 'Ask me'], ['looks', 'Don’t ask']] as const
/** What an app they added says about itself. Saying that something only looks is up to them, for all of those at once or one by one. */
function ItCan({ does, trust }: { does: Does[]; trust: (on: boolean, which: Does[]) => void }) {
  const [isOpen, setIsOpen] = useState(does.length <= IN_SIGHT), looks = does.filter((one) => one.looks), rest = does.length - looks.length, trusted = looks.filter((one) => one.trusted).length, changed = does.filter((one) => one.changed)
  return (
    <>
      <h2 className="part">What it says it can do</h2>
      {looks.length > 0 && <Setting name={looks.length === 1 ? 'One thing that only looks' : `${looks.length} things that only look`} why={changed.length ? `It changed ${changed.length === 1 ? `“${plain(changed[0]!.name)}”` : `${changed.length} of them`} since, so I ask again.` : 'So it says. Do you believe it? Then I don’t have to ask each time.'}><Choice name="Things that only look" of={LOOKS} now={trusted === looks.length ? 'looks' : trusted ? 'some' : 'ask'} change={(to) => trust(to === 'looks', looks)} /></Setting>}
      {rest > 0 && <Setting name={rest === 1 ? 'One thing that changes something' : `${rest} things that may change something`}><span className="soft small">I ask each time</span></Setting>}
      {isOpen ? <div className="its">{does.map((one) => <Setting key={one.name} name={plain(one.name)} why={one.says}>{one.changes ? <span className="soft small">I ask each time</span> : <Choice name={plain(one.name)} of={LOOKS} now={one.trusted ? 'looks' : 'ask'} change={(to) => trust(to === 'looks', [one])} />}</Setting>)}</div> : <p className="gap"><Button look="plain" onClick={() => setIsOpen(true)}>See each one</Button></p>}
    </>
  )
}

/** Google ends every key at once when one is taken back there, so there I only delete mine. */
const isGoogles = ({ app }: App) => app.startsWith('google') || app === 'gmail' || app === 'youtube'
const GOOGLES_PAGE = 'https://myaccount.google.com/connections'
function Off({ app, open, waits, close, off }: { app: App; open: boolean; waits: boolean; close: () => void; off: (forget: boolean) => void }) {
  const isOff = app.stands === 'off', [forget, setForget] = useState(false)
  if (isOff) return <Task title={`Forget ${app.name}?`} open={open} close={close}><p>What you allowed there and what you used it for is gone then.</p><div className="end"><Button onClick={() => off(true)}>Forget it</Button><Button look="plain" onClick={close}>Keep it</Button></div></Task>
  return (
    <Task title={`Disconnect ${app.name}?`} open={open} close={close}>
      <p>I give my key back. What I sent and made there stays where it is.{waits && ' What’s waiting to go out there won’t go.'}</p>
      {isGoogles(app) && <p className="small">Google also has its own list of who’s let in. There you can take it off for all your Google apps at once. <a className="link" href={GOOGLES_PAGE} target="_blank" rel="noreferrer">Google’s list</a></p>}
      <SwitchSetting name="Also forget what I know about it" why="What you allow there, and what you use it for" on={forget} change={setForget} />
      <div className="end"><Button onClick={() => off(forget)}>Disconnect</Button><Button look="plain" onClick={close}>Keep it</Button></div>
    </Task>
  )
}

function Name({ now, keep }: { now: string; keep: (name: string) => void }) {
  const [words, setWords] = useState(now)
  return (
    <form className="fields" onSubmit={(form: FormEvent) => { form.preventDefault(); keep(words.trim()) }}>
      <label className="field">Its name<input value={words} placeholder="Work" maxLength={40} autoComplete="off" onChange={(typed) => setWords(typed.target.value)} /></label>
      <div className="end"><Button type="submit">Keep it</Button></div>
    </form>
  )
}
