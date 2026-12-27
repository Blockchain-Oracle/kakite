'use client'

import { BookA, ChevronDown, History, LayoutGrid, Smartphone } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { JOBS, isReady, pathTo } from '@app/core/constants/jobs'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { homePath, type Language, LANGUAGE_NAMES, LANGUAGES, LOCALES } from '@app/core/i18n'
import { frameWords } from '@app/core/i18n/frame'
import { phoneWords } from '@app/core/i18n/phone'
import { Mark } from '@app/ui/components/mark'
import { type Device, DeviceProvider, page } from '@app/ui/frame/device'
import { FrameProvider } from '@app/ui/frame/frame'
import { HandLine } from '@app/ui/frame/line-under'
import { useArrival } from '@app/ui/hooks/use-arrival'
import { keepNow, keptNow, PHONE_SHOWN } from '@app/ui/hooks/use-kept'
import { RunningLine } from '@app/ui/running/running-line'
import { FLAG } from './landing/flags'
import { ask, howNow, startWorker, useHow } from './phone/how'
import { PhoneSheet } from './phone/phone-sheet'
import '@app/ui/frame/notch.css'

/** "Copied" is read first. */
const OFFERED_AFTER_MS = 1_600

/** The notch from the front page, holding the jobs themselves. It stays put while the pages under it change. */
export function AppFrame({ language, children }: { language: Language; children: ReactNode }) {
  const words = frameWords(language)
  const here = usePathname()
  const phone = phoneWords(language)
  const [isOpen, setIsOpen] = useState(false)
  /** What's in the drawer. It stays while the drawer closes. */
  const [inside, setInside] = useState<'languages' | 'phone'>('languages')
  /** They pressed for it, so the focus goes along. */
  const [isAsked, setIsAsked] = useState(false)
  const how = useHow()
  const header = useRef<HTMLElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const places = JOBS.filter(isReady).map((id) => ({ id, name: words.jobs[id], short: words.short[id], href: pathTo(language, id) }))
  const others = [
    { href: pathTo(language, 'kept'), name: words.titles.kept, Icon: History },
    { href: pathTo(language, 'apps'), name: words.titles.apps, Icon: LayoutGrid },
    { href: pathTo(language, 'mine'), name: words.titles.mine, Icon: BookA },
  ]
  const same = (id: Language) => {
    const place = here.replace(homePath(language) === '/' ? /^/ : new RegExp(`^${homePath(language)}`), '')
    return id === 'en' ? place : `/${id}${place}`
  }

  const [device] = useState<Device>(() => ({
    ...page,
    // The first time their words went somewhere from a phone is when it has proved itself. It's offered then, and never again.
    copy: async (text) => {
      await page.copy(text)
      if (keptNow('device', PHONE_SHOWN) || !matchMedia('(width < 48rem)').matches || !howNow()) return
      keepNow('device', PHONE_SHOWN, 'yes')
      setTimeout(() => {
        setInside('phone')
        setIsAsked(false)
        setIsOpen(true)
      }, OFFERED_AFTER_MS)
    },
  }))

  const showPhone = () => {
    setInside('phone')
    setIsAsked(true)
    setIsOpen(true)
  }
  // From the front page.
  useArrival({ phone: showPhone })
  useEffect(() => void startWorker().catch(() => {}), [])
  useEffect(() => {
    if (!isOpen) return
    const press = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setIsOpen(false)
    }
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setIsOpen(false)
      opener.current?.focus()
    }
    addEventListener('pointerdown', press)
    addEventListener('keydown', key)
    return () => {
      removeEventListener('pointerdown', press)
      removeEventListener('keydown', key)
    }
  }, [isOpen])

  /** Closed from inside: the focus goes back to what opened it. */
  const close = () => {
    if (header.current?.contains(document.activeElement)) opener.current?.focus()
    setIsOpen(false)
  }

  return (
    <DeviceProvider device={device}>
      <FrameProvider places={places} LinkTo={Link}>
        <div aria-hidden className="notch-above" />
        <header ref={header} className="notch notch-app" data-open={isOpen ? inside : undefined}>
          <div className="notch-bar">
            <Link href={homePath(language)} className="notch-name">
              <Mark className="size-[1.12em]" />
              <span>{PRODUCT_NAME}</span>
            </Link>
            <nav aria-label={words.places} className="notch-links">
              {places.map(({ id, name, href }) => (
                <Link key={id} href={href} aria-current={here === href ? 'page' : undefined}>
                  {name}
                  <HandLine />
                </Link>
              ))}
            </nav>
            {others.map(({ href, name, Icon }) => (
              <Link key={href} href={href} aria-current={here === href ? 'page' : undefined} aria-label={name} title={name} className="notch-round notch-mine">
                <Icon aria-hidden /> <span>{name}</span>
              </Link>
            ))}
            <button
              ref={opener}
              type="button"
              aria-expanded={isOpen}
              aria-controls="notch-drawer"
              aria-label={`${words.language}: ${LANGUAGE_NAMES[language]}`}
              onClick={() => {
                setInside('languages')
                setIsOpen(!isOpen)
              }}
              className="notch-round"
            >
              <img src={FLAG[language]} alt="" width={20} height={20} /> <ChevronDown aria-hidden />
            </button>
          </div>
          <RunningLine language={language} href={pathTo(language, 'status')} />
          <div id="notch-drawer" className="notch-drawer" inert={!isOpen}>
            <div className="notch-inside">
              {inside === 'phone' && how ? (
                <PhoneSheet how={how} name={PRODUCT_NAME} words={phone} isAsked={isAsked} onAdd={() => void ask().then(close)} onClose={close} />
              ) : (
                <>
                  {/* On a phone the two at the top are only pictures. Here they have their names. */}
                  <ul className="notch-picks notch-named">
                    {others.map(({ href, name, Icon }) => (
                      <li key={href}>
                        <Link href={href} aria-current={here === href ? 'page' : undefined} onClick={() => setIsOpen(false)}>
                          <Icon aria-hidden /> {name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <ul className="notch-picks">
                    {LANGUAGES.map((id) => (
                      <li key={id}>
                        <a href={same(id)} lang={LOCALES[id]} hrefLang={LOCALES[id]} aria-current={id === language ? 'page' : undefined}>
                          <img src={FLAG[id]} alt="" width={28} height={28} />
                          {LANGUAGE_NAMES[id]}
                        </a>
                      </li>
                    ))}
                  </ul>
                  {how && (
                    <button type="button" onClick={showPhone} className="notch-phone">
                      <Smartphone aria-hidden /> {phone.menu}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </header>
        <main className="mx-auto w-[min(84.375rem,100%)] px-4 pt-[calc(4rem+var(--above))] pb-4 sm:px-6 lg:pt-[calc(5rem+var(--above))] lg:pb-10">{children}</main>
      </FrameProvider>
    </DeviceProvider>
  )
}
