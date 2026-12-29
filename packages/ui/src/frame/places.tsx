import { needsThem } from '@kakite/core/apps'
import type { Place } from '@kakite/core/places'
import { House, Library, Link, UserRound, Users, type LucideIcon } from 'lucide-react'
import { useMe } from '../data/me.ts'
import { useThings } from '../data/things.ts'
import { Face } from '../parts/face.tsx'
import { Go, useWhere } from './where.tsx'

const MENU: { place: Place; name: string; Icon: LucideIcon }[] = [
  { place: 'home', name: 'Home', Icon: House },
  { place: 'talk', name: 'Talk', Icon: Users },
  { place: 'library', name: 'Library', Icon: Library },
  { place: 'apps', name: 'Apps', Icon: Link },
  { place: 'you', name: 'You', Icon: UserRound },
]

export function Places() {
  const { place: here } = useWhere()
  const { data: me } = useMe(), isBroken = useThings().apps.some(needsThem)
  return (
    <nav className="places" aria-label="Places">
      {MENU.map(({ place, name, Icon }) => (
        <Go key={place} to={[place]} aria-current={place === here ? 'page' : undefined}>
          {place === 'you' && me?.person && !me.person.guest ? <Face name={me.person.name || me.person.email} /> : <Icon size={22} strokeWidth={1.9} aria-hidden />}
          {name}
          {place === 'apps' && isBroken && <i className="dot"><span className="sr">One of them needs you</span></i>}
        </Go>
      ))}
    </nav>
  )
}
