import { useEffect, useState, useSyncExternalStore } from 'react'
import { device } from '../data/this-device.ts'
import { lookCloser, whichFrom } from '../data/which.ts'
import { readLocal, writeLocal } from '../data/local.ts'
import { useWaits } from './needs-you.tsx'
import { needsThem } from '@kakite/core/apps'
import type { Place } from '@kakite/core/places'
import { Blocks, BookText, Ear, House, PanelLeft, UserRound, Users, X, type LucideIcon } from 'lucide-react'
import { useHomeNow } from '../data/home-sounds.ts'
import { useMe } from '../data/me.ts'
import { useThings } from '../data/things.ts'
import { Face } from '../parts/face.tsx'
import { Go, useWhere } from './where.tsx'

const MENU: { place: Place; name: string; Icon: LucideIcon }[] = [
  { place: 'home', name: 'Home', Icon: House },
  { place: 'talk', name: 'Talk', Icon: Users },
  { place: 'library', name: 'Library', Icon: BookText },
  { place: 'apps', name: 'Apps', Icon: Blocks },
  { place: 'you', name: 'You', Icon: UserRound },
]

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
  const compact = useSyncExternalStore(watch, () => matchMedia(narrow).matches, () => false)
  const [opened, setOpened] = useState(false)
  const [download, show] = useState(false)
  const folded = compact ? !opened : manual
  const toggle = () => {
    if (compact) setOpened(!opened)
    else { writeLocal(foldedByHand, manual ? 'no' : 'yes'); setManual(!manual) }
  }
  useEffect(() => {
    if (device().app === 'web' && readLocal(noDownload) !== 'yes') void lookCloser(whichFrom(navigator.userAgent)).then(which => show(which === 'mac'))
  }, [])
  useEffect(() => {
    if (device().app !== 'mac') return
    const key = (event: KeyboardEvent) => {
      if (event.metaKey && event.ctrlKey && event.code === 'KeyS') { event.preventDefault(); toggle() }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const { place: here } = useWhere()
  const { data: me } = useMe(), isBroken = useThings().apps.some(needsThem), isListening = useHomeNow().is === 'on'
  return (
    <nav className="places" aria-label="Places" data-folded={folded}>
      <button className="fold-side" aria-expanded={!folded} aria-label={folded ? 'Open sidebar' : 'Fold sidebar'} onClick={toggle}><PanelLeft size={20} aria-hidden /></button>
      {MENU.map(({ place, name, Icon }) => (
        <Go key={place} to={[place]} aria-current={place === here ? 'page' : undefined}>
          {place === 'you' && me?.person && !me.person.guest ? <Face name={me.person.name || me.person.email} /> : <Icon size={22} strokeWidth={1.9} aria-hidden />}
          <span>{name}</span>
          {place === 'home' && here !== 'home' && !folded && !loading && count > 0 && <span className="need-count">{count}</span>}
          {/* A microphone that's on is never a secret. */}
          {place === 'you' && isListening && <i className="ears"><Ear size={13} strokeWidth={2.6} aria-hidden /><span className="sr">I’m listening for sounds</span></i>}
          {place === 'apps' && isBroken && <i className="dot"><span className="sr">One of them needs you</span></i>}
        </Go>
      ))}
      {download && !folded && <div className="desk-download">
        <p>On this Mac I can write in all your apps.</p>
        <button className="get-desktop" onClick={() => window.open('/get', '_blank', 'noopener')}>Get Kakite</button>
        <button aria-label="Dismiss Mac download" onClick={() => { writeLocal(noDownload, 'yes'); show(false) }}><X size={15} aria-hidden /></button>
      </div>}
    </nav>
  )
}
