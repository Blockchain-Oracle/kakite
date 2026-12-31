import {
  Bell,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CircleUser,
  Copy,
  Download,
  Ear,
  Eye,
  HeartHandshake,
  Keyboard,
  Languages,
  Pencil,
  SunMoon,
  Type,
  User,
  Users,
  Video,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { GET_IT } from '@kakite/core/mac-app'
import { device } from '../data/this-device.ts'
import { PageHead } from '../frame/page-head.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'
import { Account } from './account.tsx'
import { CameraPart } from './camera.tsx'
import { LanguagesPart } from './languages.tsx'
import { Looks } from './looks.tsx'
import { MadeWith } from './made-with.tsx'
import { MaySeePart } from './may-see.tsx'
import { SavedTexts, Tricks } from './named.tsx'
import { Names } from './names.tsx'
import { NotYet } from './not-yet.tsx'
import { PhoneCamera } from './phone-camera.tsx'
import { SignerPart } from './signer.tsx'
import { SoundsPart } from './sounds.tsx'
import { Writing } from './writing.tsx'
import { YourKey } from './your-key.tsx'

type Part = {
  id: string
  name: string
  Icon: LucideIcon
  page: ReactNode
  /** Not on every device. */ isHere?: () => boolean
}
const later = (id: string, name: string, Icon: LucideIcon): Part => ({ id, name, Icon, page: <NotYet /> })

const GROUPS: [string, Part[]][] = [
  [
    'What I know',
    [
      later('remembered', 'Remembered', Bookmark),
      later('people', 'People', Users),
      { id: 'words', name: 'Names and words', Icon: Type, page: <Names /> },
      { id: 'texts', name: 'Saved texts', Icon: Copy, page: <SavedTexts /> },
      { id: 'tricks', name: 'Things you taught me', Icon: Zap, page: <Tricks /> },
    ],
  ],
  [
    'Signing',
    [
      { id: 'signer', name: 'The signer', Icon: User, page: <SignerPart /> },
      { id: 'camera', name: 'Your camera', Icon: Video, page: <CameraPart /> },
      { id: 'key', name: 'Your key', Icon: Keyboard, page: <YourKey />, isHere: () => Boolean(device().key) },
      { id: 'writing', name: 'How I write', Icon: Pencil, page: <Writing /> },
      { id: 'sounds', name: 'Sounds and calls', Icon: Ear, page: <SoundsPart /> },
      { id: 'languages', name: 'Languages', Icon: Languages, page: <LanguagesPart /> },
      { id: 'look', name: 'How it looks', Icon: SunMoon, page: <Looks /> },
      later('alerts', 'Alerts', Bell),
    ],
  ],
  [
    'Private',
    [
      { id: 'sees', name: 'What I may see', Icon: Eye, page: <MaySeePart /> },
      { id: 'account', name: 'Account', Icon: CircleUser, page: <Account /> },
    ],
  ],
  ['About Kakite', [{ id: 'made-with', name: 'Made with', Icon: HeartHandshake, page: <MadeWith /> }]],
]
const PARTS = GROUPS.flatMap(([, parts]) => parts)
export const partOf = (id: string) => PARTS.find((one) => one.id === id && (one.isHere?.() ?? true))
/** Pages one step further in, by the part they belong to. */
const FURTHER: Record<string, { name: string; page: ReactNode }> = {
  'camera/phone': { name: 'Your phone as the camera', page: <PhoneCamera /> },
}
/** On a computer something is always open beside the list. */
const OPENS_FIRST = 'account'

export function You() {
  const { inside } = useWhere(),
    [id = OPENS_FIRST] = inside,
    isIn = inside.length > 0
  const part = partOf(id),
    further = inside.length > 1,
    open = further ? FURTHER[inside.join('/')] : part
  return (
    <div className="you">
      <nav className="groups" aria-label="You" data-hidden={isIn ? '' : undefined}>
        <PageHead place="you" name="You" isPhoneOnly />
        {GROUPS.map(([name, parts]) => (
          <div key={name}>
            <h2>{name}</h2>
            {parts
              .filter(({ isHere }) => isHere?.() ?? true)
              .map(({ id: to, name: says, Icon }) => (
                <Go key={to} to={['you', to]} aria-current={to === part?.id ? 'page' : undefined}>
                  <Icon size={20} aria-hidden />
                  <span>{says}</span>
                  <ChevronRight className="go" size={20} aria-hidden />
                </Go>
              ))}
          </div>
        ))}
        {device().app === 'web' && (
          <div>
            <h2>On your computer</h2>
            <a href={GET_IT}>
              <Download size={20} aria-hidden />
              <span>Get the app</span>
              <ChevronRight className="go" size={19} aria-hidden />
            </a>
          </div>
        )}
      </nav>
      <section className="pane" data-hidden={isIn ? undefined : ''}>
        <header>
          {further && part ? (
            <Go className="back" to={['you', part.id]}>
              <ChevronLeft size={20} aria-hidden />
              {part.name}
            </Go>
          ) : (
            <Go className="back phone-only" to={['you']}>
              <ChevronLeft size={20} aria-hidden />
              You
            </Go>
          )}
          <h1>{open?.name ?? 'I can’t find this page'}</h1>
        </header>
        {open?.page}
      </section>
    </div>
  )
}
