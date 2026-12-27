'use client'

import { ChevronDown, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { pathTo } from '@app/core/constants/jobs'
import { type AnyPage, samePageIn } from '@app/core/constants/site'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { homePath, type Language, LANGUAGE_NAMES, LANGUAGES, LOCALES, tryPath } from '@app/core/i18n'
import { Mark } from '@app/ui/components/mark'
import { FLAG } from './flags'
import { askForJob, startGuide } from './guide'
import { JobTile, TILE_ORDER, type TileId } from './job-tile'
import { coverPage, LESS_MOVEMENT, useMedia } from './show'
import type { LandingWords } from './words'

type Drawer = 'jobs' | 'languages' | 'all'

type HeaderProps = {
  words: LandingWords
  language: Language
  /** The front page's first line in every language, so pointing at a language shows it. */
  firstLines: Record<Language, readonly [string, string]>
  /** Any page but the front one: its links to parts of the front page go there first. */
  page?: AnyPage | undefined
}

/** The header hangs from the top of the page like the notch of a Mac, and its menus drop out of it as our camera does. */
export function Header({ words, language, firstLines, page }: HeaderProps) {
  const { nav } = words
  const tryHref = tryPath(language)
  const home = page ? homePath(language) : ''
  const [open, setOpen] = useState<Drawer>()
  // The last drawer stays drawn while it slides back up.
  const [drawer, setDrawer] = useState<Drawer>('jobs')
  const [pointed, setPointed] = useState<Language>(language)
  // Pointing at a job makes its person sign at once. Until then they take turns, one at a time.
  const [pointedJob, setPointedJob] = useState<TileId>()
  const [turn, setTurn] = useState(0)
  const [hasOpened, setHasOpened] = useState(false)
  const hasRoom = useMedia('(min-width: 48rem)')
  const wantsLess = useMedia(LESS_MOVEMENT)
  const header = useRef<HTMLElement>(null)
  const opener = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    coverPage(true)
    const press = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(undefined)
    }
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(undefined)
      opener.current?.focus()
    }
    addEventListener('pointerdown', press)
    addEventListener('keydown', key)
    return () => {
      coverPage(false)
      removeEventListener('pointerdown', press)
      removeEventListener('keydown', key)
    }
  }, [open])

  const close = () => setOpen(undefined)
  const showsJobs = open === 'jobs' || open === 'all'
  const signing = showsJobs ? (pointedJob ?? (wantsLess ? undefined : TILE_ORDER[turn % TILE_ORDER.length])) : undefined
  const toggle = (which: Drawer) => ({
    type: 'button' as const,
    'aria-expanded': open === which,
    'aria-controls': 'notch-drawer',
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      opener.current = event.currentTarget
      setDrawer(which)
      setPointed(language)
      setHasOpened(true)
      setOpen(open === which ? undefined : which)
    },
  })

  const jobs = (
    <div>
      <ul className="notch-jobs">
        {TILE_ORDER.map((id) => (
          <JobTile
            key={id}
            id={id}
            name={nav.jobs[id]}
            href={{ sign: tryHref, read: pathTo(language, 'read'), videos: `${home}#videos`, calls: page ? pathTo(language, 'calls') : '#how' }[id]}
            isLoaded={hasOpened && hasRoom}
            isSigning={signing === id}
            onPoint={(isPointed) => setPointedJob((last) => (isPointed ? id : last === id ? undefined : last))}
            onSigned={() => setTurn(TILE_ORDER.indexOf(id) + 1)}
            onPick={(event) => {
              close()
              if (page || (id !== 'read' && id !== 'calls')) return
              // The Mac further down shows this one itself.
              event.preventDefault()
              askForJob(id === 'read' ? 'read' : 'call')
            }}
          />
        ))}
      </ul>
      {!page && (
        <button type="button" className="notch-around motion-reduce:hidden" onClick={() => (close(), startGuide())}>
          {nav.around}
        </button>
      )}
    </div>
  )
  const languages = (
    <div className="notch-languages">
      <ul>
        {LANGUAGES.map((id) => (
          <li key={id}>
            <a
              href={samePageIn(id, page)}
              lang={LOCALES[id]}
              hrefLang={LOCALES[id]}
              aria-current={id === language ? 'page' : undefined}
              onPointerEnter={() => setPointed(id)}
              onFocus={() => setPointed(id)}
            >
              <img src={FLAG[id]} alt="" width={28} height={28} />
              {LANGUAGE_NAMES[id]}
            </a>
          </li>
        ))}
      </ul>
      <p key={pointed} lang={pointed} aria-hidden>
        {firstLines[pointed][0]}
        <br />
        {firstLines[pointed][1]}
      </p>
    </div>
  )

  return (
    <header ref={header} className="notch" data-open={open}>
      <div className="notch-bar">
        <a href={`${home}#start`} className="notch-name" onClick={close}>
          <Mark className="size-[1.12em]" />
          {PRODUCT_NAME}
        </a>
        <nav aria-label={nav.label} className="notch-links">
          <button {...toggle('jobs')}>
            {nav.what} <ChevronDown aria-hidden />
          </button>
          <a href={`${home}#questions`} onClick={close}>
            {nav.questions}
          </a>
          <button {...toggle('languages')} aria-label={`${nav.language}: ${LANGUAGE_NAMES[language]}`}>
            <img src={FLAG[language]} alt="" width={20} height={20} /> {LANGUAGE_NAMES[language]} <ChevronDown aria-hidden />
          </button>
        </nav>
        <Link href={tryHref} className="notch-start">
            {words.start}
          </Link>
        <button {...toggle('all')} aria-label={open ? nav.close : nav.menu} className="notch-menu">
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
        </button>
      </div>
      <div id="notch-drawer" className="notch-drawer" inert={!open}>
        <div className="notch-inside">
          {drawer !== 'languages' && jobs}
          {drawer === 'all' && (
            <a href={`${home}#questions`} className="notch-line" onClick={close}>
              {nav.questions}
            </a>
          )}
          {drawer !== 'jobs' && languages}
        </div>
      </div>
    </header>
  )
}
