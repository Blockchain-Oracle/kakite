import { BookA, BookOpenText, Clapperboard, History, LayoutGrid, Phone, Settings as SettingsIcon } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react'
import { pathTo } from '@app/core/constants/jobs'
import { PRODUCT_NAME } from '@app/core/constants/product'
import type { Language } from '@app/core/i18n'
import { keyCaps, macWords } from '@app/core/i18n/mac'
import { macVideoWords } from '@app/core/i18n/mac-videos'
import { askMac, hearMac } from '@app/core/mac/ask'
import { takeVideos } from '@app/core/mac/handover'
import { type Place, PLACES, type Settings } from '@app/core/mac/contract'
import { Mark } from '../components/mark'
import { AppsScreen } from '../connected/apps-screen'
import { DeviceProvider } from '../frame/device'
import { FrameProvider } from '../frame/frame'
import { HandLine } from '../frame/line-under'
import { ANSWERING, keepNow, keptNow, LETTER } from '../hooks/use-kept'
import { keptLetter } from '../hooks/use-letter'
import { macLanguage, useMacDevice, useMacSettings } from '../hooks/use-mac'
import { useVideoDesk } from '../hooks/use-video-desk'
import { KeptScreen } from '../kept/kept-screen'
import { ReadScreen } from '../reading/read-screen'
import { RunningLine } from '../running/running-line'
import { isDone } from '../videos/video-sheet'
import { VideosScreen } from '../videos/videos-screen'
import { MacCalls } from './mac-calls'
import { MacMine, useWayKeys } from './mac-words'
import { SettingsScreen } from './settings-screen'
import { StartScreen } from './start-screen'

const TABS = [
  ['kept', History],
  ['read', BookOpenText],
  ['videos', Clapperboard],
  ['calls', Phone],
] as const
/** What changes how it works, beside what it does. */
const CHOICES = [
  ['apps', LayoutGrid],
  ['words', BookA],
  ['settings', SettingsIcon],
] as const

const isPlace = (name: string): name is Place => (PLACES as readonly string[]).includes(name)
const listen = (listener: () => void) => {
  addEventListener('hashchange', listener)
  return () => removeEventListener('hashchange', listener)
}
const placeNow = (): Place => {
  const name = location.hash.slice(1)
  return isPlace(name) ? name : 'kept'
}
const go = (place: Place) => {
  location.hash = place
  scrollTo(0, 0)
}

/** Signing always happens in the panel, over whatever they're writing in. Reading a letter, it knows what they're answering. */
const sign = () => {
  const about = keptNow('session', ANSWERING) ? keptLetter(keptNow('session', LETTER))?.english : undefined
  keepNow('session', ANSWERING, '')
  void askMac('sign', { about })
}

type LinkProps = { href: string; className?: string; children: ReactNode; 'aria-label'?: string; inert?: boolean }
/** The shared screens link to each other the way the web page does. Here a link opens a tab, or the panel. */
const MacLink = ({ href, children, ...rest }: LinkProps) => {
  const place = PLACES.find((name) => href.endsWith(`/${name}`)) ?? 'kept'
  return href.endsWith('/try') ? (
    <button type="button" {...rest} onClick={sign}>
      {children}
    </button>
  ) : (
    <a href={`#${place}`} {...rest}>
      {children}
    </a>
  )
}

export function HomeApp() {
  const settings = useMacSettings()
  return settings ? <Home settings={settings} /> : null
}

function Home({ settings }: { settings: Settings }) {
  const place = useSyncExternalStore(listen, placeNow)
  const language = macLanguage(settings)
  const device = useMacDevice(settings)
  const [videoNow, desk] = useVideoDesk(device.base)
  useWayKeys(settings)
  useEffect(() => hearMac('go', go), [])
  // One dropped on the notch.
  useEffect(
    () =>
      takeVideos((film) => {
        go('videos')
        void desk.open(film, film instanceof File ? film.name : '')
      }),
    [desk],
  )
  const { isGoing } = videoNow
  const done = !isGoing && isDone(videoNow) ? videoNow.video?.name : undefined
  const wasGoing = useRef(false)
  useEffect(() => {
    if (isGoing === wasGoing.current) return
    wasGoing.current = isGoing
    void askMac('reading', { isOn: isGoing, done })
  }, [isGoing, done])
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  return (
    <DeviceProvider device={device}>
      <FrameProvider places={[]} LinkTo={MacLink}>
        {place === 'start' ? (
          <StartScreen settings={settings} language={language} />
        ) : (
          <>
            <Header place={place} settings={settings} language={language} base={device.base} />
            <main className="mx-auto w-[min(84.375rem,100%)] px-4 pt-16 pb-4 sm:px-6 lg:pt-20 lg:pb-10">
              {place === 'kept' && <KeptScreen language={language} />}
              {place === 'read' && <ReadScreen language={language} />}
              {place === 'videos' && <VideosScreen language={language} words={macVideoWords(language)} camera={settings.camera ?? undefined} />}
              {place === 'calls' && <MacCalls settings={settings} language={language} />}
              {place === 'apps' && <AppsScreen language={language} />}
              {place === 'words' && <MacMine settings={settings} language={language} />}
              {place === 'settings' && <SettingsScreen settings={settings} language={language} />}
            </main>
          </>
        )}
      </FrameProvider>
    </DeviceProvider>
  )
}

/** The notch, in the window as on the web page. The window is moved by the strip behind it. */
function Header({ place, settings, language, base = '' }: { place: Place; settings: Settings; language: Language; base?: string }) {
  const { home, menu } = macWords(language)
  return (
    <>
      <div className="notch-strip" />
      <header className="notch notch-app notch-mac">
        <div className="notch-bar">
          <span className="notch-name" aria-label={PRODUCT_NAME} role="img">
            <Mark className="size-[1.12em]" />
          </span>
          <nav aria-label={PRODUCT_NAME} className="notch-links">
            {TABS.map(([id, Icon]) => (
              <a key={id} href={`#${id}`} onClick={() => scrollTo(0, 0)} aria-current={place === id ? 'page' : undefined} aria-label={home.tabs[id]} title={home.tabs[id]}>
                <Icon aria-hidden className="notch-icon" />
                <span className="notch-word">{home.tabs[id]}</span>
                <HandLine />
              </a>
            ))}
          </nav>
          {CHOICES.map(([id, Icon]) => (
            <a key={id} href={`#${id}`} onClick={() => scrollTo(0, 0)} aria-current={place === id ? 'page' : undefined} aria-label={home.tabs[id]} title={home.tabs[id]} className="notch-round">
              <Icon aria-hidden />
            </a>
          ))}
          <button type="button" onClick={sign} className="notch-start">
            {menu.sign} <kbd className="ml-2 font-sans text-small font-medium whitespace-nowrap text-ink-quiet">{keyCaps(settings.signKey, language).join(' ')}</kbd>
          </button>
        </div>
        <RunningLine language={language} base={base} href={`${base}${pathTo(language, 'status')}`} isOutside />
      </header>
    </>
  )
}
