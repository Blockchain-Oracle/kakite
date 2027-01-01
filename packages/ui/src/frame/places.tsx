import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { device } from '../engine/device.ts'
import { lookCloser, whichFrom } from '../engine/which-computer.ts'
import { readLocal, writeLocal } from '../engine/local.ts'
import { useWaits } from './needs-you.tsx'
import { needsThem } from '@kakite/core/apps/app'
import type { Place } from '@kakite/core/places'
import { Ear, PanelLeft, X } from 'lucide-react'
import { useHomeNow } from '../use/home-sounds.ts'
import { useThings } from '../use/things.ts'
import { Face } from '../parts/face.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'
import { useMe } from '../use/me.ts'

// The sidebar drawings use the individual moving strokes from the coded prototype.
const MENU = [
  {
    place: 'home',
    name: 'Home',
    drawing: (
      <>
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <path className="place-door" pathLength="1" d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      </>
    ),
  },
  {
    place: 'in-person',
    name: 'In person',
    drawing: (
      <>
        <path d="M18 21a8 8 0 0 0-16 0" />
        <circle cx="10" cy="8" r="5" />
        <path className="place-other" d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3" />
      </>
    ),
  },
  {
    place: 'meetings',
    name: 'Meetings',
    drawing: (
      <>
        <path className="place-lens" d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
        <rect x="2" y="6" width="14" height="12" rx="2" />
      </>
    ),
  },
  {
    place: 'library',
    name: 'Library',
    drawing: (
      <g className="place-book">
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a2.5 2.5 0 0 1 0-5H20" />
        <path d="M8 11h8" />
        <path d="M8 7h6" />
      </g>
    ),
  },
  {
    place: 'apps',
    name: 'Apps',
    drawing: (
      <>
        <path d="M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3" />
        <path className="place-block" d="M14 3h7v7h-7z" />
      </>
    ),
  },
  {
    place: 'you',
    name: 'You',
    drawing: (
      <>
        <circle className="place-head" pathLength="1" cx="12" cy="8" r="5" />
        <path className="place-body" pathLength="1" d="M20 21a8 8 0 0 0-16 0" />
      </>
    ),
  },
] satisfies { place: Place; name: string; drawing: ReactNode }[]

const narrow = '(max-width: 899px)'
const foldedByHand = 'kakite-fold-sidebar'
const noDownload = 'kakite-hide-download'
const watch = (changed: () => void) => {
  const query = matchMedia(narrow)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

export function Places() {
  const { count, loading } = useWaits()
  const [manual, setManual] = useState(() => readLocal(foldedByHand) === 'yes')
  const compact = useSyncExternalStore(
    watch,
    () => matchMedia(narrow).matches,
    () => false,
  )
  const [opened, setOpened] = useState(false)
  const [download, show] = useState(false)
  const folded = compact ? !opened : manual
  const toggle = () => {
    if (compact) setOpened(!opened)
    else {
      writeLocal(foldedByHand, manual ? 'no' : 'yes')
      setManual(!manual)
    }
  }
  useEffect(() => {
    if (device().app === 'web' && readLocal(noDownload) !== 'yes' && !readLocal('kakite-no-app'))
      void lookCloser(whichFrom(navigator.userAgent)).then((which) => show(which === 'mac'))
  }, [])
  useEffect(() => {
    if (device().app !== 'mac') return
    const key = (event: KeyboardEvent) => {
      if (event.metaKey && event.ctrlKey && event.code === 'KeyS') {
        event.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const { place: here } = useWhere()
  const { data: me } = useMe(),
    isBroken = useThings().apps.some(needsThem),
    isListening = useHomeNow().is === 'on'
  return (
    <nav className="places" aria-label="Places" data-folded={folded}>
      <button
        className="fold-side"
        aria-expanded={!folded}
        aria-label={folded ? 'Open sidebar' : 'Fold sidebar'}
        onClick={toggle}
      >
        <PanelLeft size={19} aria-hidden />
      </button>
      {MENU.map(({ place, name, drawing }) => (
        <Go key={place} to={[place]} aria-current={place === here ? 'page' : undefined}>
          {place === 'you' && me?.person && !me.person.guest ? (
            <Face name={me.person.name || me.person.email} />
          ) : (
            <svg
              className="place-icon"
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              {drawing}
            </svg>
          )}
          <span>{name}</span>
          {place === 'home' && here !== 'home' && !folded && !loading && count > 0 && (
            <span className="need-count">{count}</span>
          )}
          {/* A microphone that's on is never a secret. */}
          {place === 'you' && isListening && (
            <i className="ears">
              <Ear size={13} strokeWidth={2.6} aria-hidden />
              <span className="sr">I’m listening for sounds</span>
            </i>
          )}
          {place === 'apps' && isBroken && (
            <i className="dot">
              <span className="sr">One of them needs you</span>
            </i>
          )}
        </Go>
      ))}
      {download && !folded && (
        <div className="desk-download">
          <p>On this Mac I can write in all your apps.</p>
          <button className="get-desktop" onClick={() => window.open('/get', '_blank', 'noopener')}>
            Get Kakite
          </button>
          <button
            aria-label="Dismiss Mac download"
            onClick={() => {
              writeLocal(noDownload, 'yes')
              show(false)
            }}
          >
            <X size={15} aria-hidden />
          </button>
        </div>
      )}
    </nav>
  )
}
