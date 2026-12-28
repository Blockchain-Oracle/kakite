import { Bell, Bookmark, ChevronLeft, ChevronRight, CircleUser, Copy, Ear, Eye, Languages, Pencil, SunMoon, Type, User, Users, Video, Zap, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAsk } from '../frame/shape.tsx'
import { Go, useWhere } from '../frame/where.tsx'
import { Account } from './account.tsx'
import { CameraPart } from './camera.tsx'
import { Looks } from './looks.tsx'
import { NotYet } from './not-yet.tsx'
import { Writing } from './writing.tsx'

type Part = { id: string; name: string; Icon: LucideIcon; page: ReactNode }
const later = (id: string, name: string, Icon: LucideIcon, what: string): Part => ({ id, name, Icon, page: <NotYet what={what} /> })

const GROUPS: [string, Part[]][] = [
  ['What I know', [
    later('remembered', 'Remembered', Bookmark, 'What I remember about you, and a way to make me forget it.'),
    later('people', 'People', Users, 'Who your people are, and how you write to each of them.'),
    later('words', 'Words and signs', Type, 'Names and signs I should always get right.'),
    later('texts', 'Saved texts', Copy, 'Things you say often, like your address.'),
    later('tricks', 'Things you taught me', Zap, 'What you showed me once, so you never have to again.'),
  ]],
  ['Signing', [
    later('signer', 'The signer', User, 'Who signs to you, and how fast.'),
    { id: 'camera', name: 'Your camera', Icon: Video, page: <CameraPart /> },
    { id: 'writing', name: 'How I write', Icon: Pencil, page: <Writing /> },
    later('sounds', 'Sounds and calls', Ear, 'What I listen for, and what I tell you about.'),
    later('languages', 'Languages', Languages, 'What you sign in, and what I write in.'),
    { id: 'look', name: 'How it looks', Icon: SunMoon, page: <Looks /> },
    later('alerts', 'Alerts', Bell, 'When I tell you something, and how.'),
  ]],
  ['Private', [
    later('sees', 'What I may see', Eye, 'What I look at, and what I never do.'),
    { id: 'account', name: 'Account', Icon: CircleUser, page: <Account /> },
  ]],
]
const PARTS = GROUPS.flatMap(([, parts]) => parts)
/** On a computer something is always open beside the list. */
const OPENS_FIRST = 'account'

export function You() {
  const { inside: [id] } = useWhere()
  useAsk({ says: 'Sign or type anything' })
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
