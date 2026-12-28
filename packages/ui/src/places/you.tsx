import { Bell, Bookmark, ChevronLeft, ChevronRight, CircleUser, Copy, Ear, Eye, Languages, Pencil, SunMoon, Type, User, Users, Video, Zap, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Go, useWhere } from '../frame/where.tsx'
import { Account } from './account.tsx'
import { CameraPart } from './camera.tsx'
import { Looks } from './looks.tsx'
import { NotYet } from './not-yet.tsx'
import { Writing } from './writing.tsx'

type Part = { id: string; name: string; Icon: LucideIcon; page: ReactNode }
const later = (id: string, name: string, Icon: LucideIcon): Part => ({ id, name, Icon, page: <NotYet /> })

const GROUPS: [string, Part[]][] = [
  ['What I know', [
    later('remembered', 'Remembered', Bookmark),
    later('people', 'People', Users),
    later('words', 'Words and signs', Type),
    later('texts', 'Saved texts', Copy),
    later('tricks', 'Things you taught me', Zap),
  ]],
  ['Signing', [
    later('signer', 'The signer', User),
    { id: 'camera', name: 'Your camera', Icon: Video, page: <CameraPart /> },
    { id: 'writing', name: 'How I write', Icon: Pencil, page: <Writing /> },
    later('sounds', 'Sounds and calls', Ear),
    later('languages', 'Languages', Languages),
    { id: 'look', name: 'How it looks', Icon: SunMoon, page: <Looks /> },
    later('alerts', 'Alerts', Bell),
  ]],
  ['Private', [
    later('sees', 'What I may see', Eye),
    { id: 'account', name: 'Account', Icon: CircleUser, page: <Account /> },
  ]],
]
const PARTS = GROUPS.flatMap(([, parts]) => parts)
/** On a computer something is always open beside the list. */
const OPENS_FIRST = 'account'

export function You() {
  const { inside: [id] } = useWhere()
  const open = PARTS.find((part) => part.id === (id ?? OPENS_FIRST))
  return (
    <div className="you">
      <nav className="groups" aria-label="You" data-hidden={id ? '' : undefined}>
        <header className="head phone-only"><h1>You</h1></header>
        {GROUPS.map(([name, parts]) => (
          <div key={name}>
            <h2>{name}</h2>
            {parts.map(({ id: to, name: says, Icon }) => <Go key={to} to={['you', to]} aria-current={to === open?.id ? 'page' : undefined}><Icon size={20} aria-hidden /><span>{says}</span><ChevronRight className="go" size={20} aria-hidden /></Go>)}
          </div>
        ))}
      </nav>
      <section className="pane" data-hidden={id ? undefined : ''}>
        <header>
          <Go className="back phone-only" to={['you']}><ChevronLeft size={20} aria-hidden />You</Go>
          <h1>{open?.name ?? 'I can’t find this page'}</h1>
        </header>
        {open?.page}
      </section>
    </div>
  )
}
