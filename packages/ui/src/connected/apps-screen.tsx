'use client'

import { Search } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { endApp, findApps } from '@app/core/connected/api'
import { type App, type AppsFound, type ConnectedApp, type Ending, handBack, isEnding, TO_MAC } from '@app/core/connected/contract'
import { APP_ID } from '@app/core/constants/app-id'
import { pathTo } from '@app/core/constants/jobs'
import type { Language } from '@app/core/i18n'
import { connectedWords } from '@app/core/i18n/connected'
import { buttonLook, TextButton, textButtonLook } from '../components/button'
import { useDevice } from '../frame/device'
import { useFrame } from '../frame/frame'
import { JobBar } from '../frame/job-bar'
import { AppLogo } from './app-logo'
import { tellEnding, useConnect, useConnected } from './use-connect'
import { WhoElse } from './who-else'

/** Until they type. Two rows of a wide screen, four of a phone. */
const AT_FIRST = 12
const SETTLES_MS = 180
const LONGEST_SEARCH = 80

type Arrived = { how: Ending } | ReturnType<typeof handBack.read>
/** Back from signing in: how it ended stands in the address, once. It's gone from there after the first look, so nothing may call that look off. */
function useArrived() {
  const [arrived, setArrived] = useState<Arrived>()
  useEffect(() => {
    const how = new URLSearchParams(location.search).get('apps')
    const back = handBack.read(location.hash.slice(1))
    if (!how) return
    history.replaceState(history.state, '', location.pathname)
    if (how === TO_MAC && back.ticket) {
      location.assign(`${APP_ID}://apps#${back.ticket}`)
      setTimeout(() => setArrived(back))
      return
    }
    if (!isEnding(how)) return
    tellEnding(how)
    // Only a window that we opened ourselves goes away. Any other stays, and says it here.
    if (how === 'connected') window.close()
    setTimeout(() => setArrived({ how }))
  }, [])
  return arrived
}

/** The apps there are for these words. The last ones stay until the next are here. */
function useFound(words: string) {
  const { base } = useDevice()
  const [found, setFound] = useState<AppsFound & { words: string }>()
  const [isFailed, setIsFailed] = useState(false)
  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const next = await findApps({ base, words, signal })
        setIsFailed(false)
        setFound({ ...next, words })
      } catch {
        if (!signal?.aborted) setIsFailed(true)
      }
    },
    [base, words],
  )
  useEffect(() => {
    const stop = new AbortController()
    const settle = setTimeout(() => void load(stop.signal), words ? SETTLES_MS : 0)
    return () => {
      clearTimeout(settle)
      stop.abort()
    }
  }, [load, words])
  return { found, isFailed, again: () => void load() }
}

/** Every app there is, by its own logo. One press opens its sign-in; what they have stands on top. */
export function AppsScreen({ language }: { language: Language }) {
  const { apps: words } = connectedWords(language)
  const { base } = useDevice()
  const { LinkTo } = useFrame()
  const arrived = useArrived()
  const { now, load } = useConnected()
  const { now: connecting, start, clear } = useConnect(language, () => void load())
  const [typed, setTyped] = useState('')
  const wanted = typed.trim()
  const { found, isFailed, again } = useFound(wanted)
  const [off, setOff] = useState<{ name: string; isOff: boolean }>()
  const on = now && now !== 'failed' ? now.on : []
  const isOn = (slug: string) => on.some((app) => app.slug === slug)

  const disconnect = async ({ slug, name }: ConnectedApp) => {
    clear()
    const isOff = await endApp({ base, slug }).then(
      ({ isEnded }) => isEnded,
      () => false,
    )
    setOff({ name, isOff })
    void load()
  }
  const connect = (app: App) => {
    setOff(undefined)
    void start(app)
  }

  if (arrived && 'ticket' in arrived)
    return (
      <div className="mx-auto grid w-full max-w-[56rem] justify-items-start gap-5 pt-4 lg:pt-8">
        {arrived.slug && <AppLogo slug={arrived.slug} name={arrived.slug} className="size-16" />}
        <h1 className="max-w-[20em] text-title font-semibold text-balance">{words.toMac}</h1>
        <a href={`${APP_ID}://apps#${arrived.ticket}`} className={buttonLook.primary}>
          {words.toMacKey}
        </a>
      </div>
    )

  const step = connecting?.step ?? (arrived && 'how' in arrived ? arrived.how : undefined)
  const canConnect = !now || now === 'failed' || now.can
  const says =
    !canConnect ? (
      words.cannot
    ) : off ? (
      (off.isOff ? words.isOff : words.notOff)(off.name)
    ) : step === 'connected' ? (
      <>
        <span>{connecting ? `${connecting.app.name}: ${words.on.toLowerCase()}.` : words.ended.connected}</span>
        <LinkTo href={pathTo(language, 'sign')} className={textButtonLook}>
          {words.sign}
        </LinkTo>
      </>
    ) : connecting && step === 'away' ? (
      <>
        <span>{`${connecting.app.name}: ${words.connecting.toLowerCase()}.`}</span>
        <TextButton onClick={() => void start(connecting.app)}>{words.again}</TextButton>
      </>
    ) : connecting && step === 'not-opened' ? (
      words.notLinked(connecting.app.name)
    ) : step && step !== 'opening' && step !== 'away' && step !== 'not-opened' ? (
      words.ended[step]
    ) : undefined

  const all = found?.apps ?? []
  const shown = wanted ? all : all.filter(({ slug }) => !isOn(slug)).slice(0, AT_FIRST)
  const more = found && !found.words ? found.all - shown.length - on.length : found ? found.all - all.length : 0

  return (
    <div className="max-lg:flex max-lg:min-h-[calc(100dvh-5rem-var(--above))] max-lg:flex-col">
      <div className="mx-auto w-full max-w-[56rem] pb-10">
        <h1 className="pt-4 text-title font-semibold lg:pt-8">{words.title}</h1>
        <p className="mt-1 text-lead text-pretty text-ink-quiet">{words.body}</p>

        {on.length > 0 && (
          <ul className="mt-6 divide-y divide-line/70 border-y border-line">
            {on.map((app) => (
              <li key={app.slug} className="flex min-h-18 items-center gap-4 py-3">
                <AppLogo slug={app.slug} name={app.name} className="size-12" />
                <span className="min-w-0 grow">
                  <span className="block text-card leading-tight font-medium text-balance">{app.name}</span>
                  <span className="block truncate text-body text-ink-quiet">{app.whose || words.on}</span>
                </span>
                <TextButton aria-label={words.offFrom(app.name)} onClick={() => void disconnect(app)}>
                  {words.off}
                </TextButton>
              </li>
            ))}
          </ul>
        )}

        {canConnect && (
          <label className="relative mt-6 block">
            <span className="sr-only">{words.find}</span>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5.5 -translate-y-1/2 text-ink-quiet" />
            <input
              type="search"
              value={typed}
              maxLength={LONGEST_SEARCH}
              placeholder={words.find}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setTyped(event.target.value)}
              className="app-find h-14 w-full rounded-full border-[1.5px] border-field bg-white pr-5 pl-12.5 text-reading font-medium outline-offset-2 placeholder:font-normal placeholder:text-ink-quiet placeholder:opacity-100 focus:border-ink"
            />
          </label>
        )}
        <output className="words-and-links mt-1 min-h-11 px-1 text-body font-medium">{says}</output>

        {!canConnect ? null : isFailed && !found ? (
          <p className="words-and-links text-body">
            <TextButton onClick={again}>{words.notNow}</TextButton>
          </p>
        ) : (
          <ul aria-label={words.find} aria-busy={!found} className="app-wall">
            {found ? shown.map((app) => <Tile key={app.slug} app={app} isOn={isOn(app.slug)} isNow={connecting?.app.slug === app.slug && (step === 'opening' || step === 'away')} words={words} onPress={() => connect(app)} />) : Array.from({ length: AT_FIRST }, (_, i) => <Waiting key={i} />)}
          </ul>
        )}
        {found && all.length === 0 && wanted && <p className="text-reading font-medium">{words.none(found.words)}</p>}
        {more > 0 && <p className="mt-4 text-body text-ink-quiet">{words.more(more)}</p>}

        <div className="mt-8 max-w-[40rem] border-t border-line pt-4 text-body text-pretty text-ink-quiet">
          <p>{words.promise}</p>
          <WhoElse language={language} />
        </div>
      </div>
      <div className="thumb-rest z-20 lg:hidden">
        <JobBar />
      </div>
    </div>
  )
}

type TileProps = { app: App; isOn: boolean; isNow: boolean; words: ReturnType<typeof connectedWords>['apps']; onPress: () => void }
const Tile = ({ app: { slug, name, about, way }, isOn, isNow, words, onPress }: TileProps) => (
  <li>
    <button type="button" className="app-tile" title={about} disabled={isOn} data-now={isNow} onClick={onPress} aria-label={isOn ? `${name}: ${words.on}` : words.connectTo(name)}>
      <AppLogo slug={slug} name={name} />
      <span>
        <span className="app-name">{name}</span>
        {(isOn || way === 'key') && <span className="app-note">{isOn ? words.on : words.needsKey}</span>}
      </span>
    </button>
  </li>
)

/** As big as what's coming, so nothing moves when it's here. */
const Waiting = () => (
  <li aria-hidden className="app-tile animate-pulse motion-reduce:animate-none">
    <span className="app-logo bg-blush!" />
    <span className="h-4 w-14 rounded-full bg-blush" />
  </li>
)
