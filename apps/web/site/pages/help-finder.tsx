'use client'

import { Hand, Search, X } from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { findHelp } from '@app/core/help/find'
import type { Language } from '@app/core/i18n'
import { buttonLook, textButtonLook } from '@app/ui/components/button'
import { PlusMark } from '../plus-mark'
import type { HelpItem } from './help-items'
import type { SiteWords } from './words'

/** The camera and everything that reads signs come along only when they're asked for. */
const HelpSign = dynamic(() => import('./help-sign'), { ssr: false })

type Groups = { fix: HelpItem[]; do: HelpItem[] }
type HelpFinderProps = { items: Groups; language: Language; words: Pick<SiteWords['help'], 'title' | 'search' | 'clear' | 'none' | 'noneFix' | 'open' | 'groups' | 'sign' | 'signed'>; counts: readonly string[]; children: ReactNode }

function Item({ item: { id, ask, lines, open }, isOpen, openName }: { item: HelpItem; isOpen: boolean; openName: string }) {
  return (
    <details id={id} className="help-item group" open={isOpen}>
      <summary>
        <span>{ask}</span>
        <PlusMark />
      </summary>
      <div>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        {open && (
          <Link href={open} className={`${textButtonLook} -ml-2 justify-self-start`}>
            {openName}
          </Link>
        )}
      </div>
    </details>
  )
}

/** With more than this left, they're still looking. */
const MOST_OPEN = 4

/** One box over everything we can explain. While they type, only what fits is left. With a few left, the best opens by itself. */
export function HelpFinder({ items, language, words, counts, children }: HelpFinderProps) {
  const [wanted, setWanted] = useState('')
  /** What's in the box was signed, and it came out in English. */
  const [isSigned, setIsSigned] = useState(false)
  const [isSigning, setIsSigning] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  /** The one a message in the product sent them to. */
  const [sentTo, setSentTo] = useState('')
  useEffect(() => {
    const go = () => setSentTo(location.hash.slice(1))
    const first = setTimeout(go)
    addEventListener('hashchange', go)
    return () => {
      clearTimeout(first)
      removeEventListener('hashchange', go)
    }
  }, [])
  useEffect(() => {
    if (sentTo) document.getElementById(sentTo)?.scrollIntoView({ block: 'center' })
  }, [sentTo])

  const isLooking = wanted.trim() !== ''
  const found = isLooking ? findHelp([...items.fix, ...items.do].map(({ id, ask, lines, english = '' }) => ({ id, ask, text: `${lines.join(' ')} ${english}` })), wanted) : undefined
  const many = found?.length ?? 0
  const best = found?.[0]
  const groups = (['fix', 'do'] as const).map((id) => ({ id, name: words.groups[id], list: found ? items[id].filter((item) => found.includes(item.id)) : items[id] }))
  const ask = (question: string, signed = false) => {
    setWanted(question)
    setIsSigned(signed)
  }

  return (
    <>
      <div className="help-top studio">
        <h1 className="text-center text-section font-[640]">{words.title}</h1>
        <form role="search" className="help-find mt-9" onSubmit={(event) => event.preventDefault()}>
          <Search aria-hidden className="size-6 shrink-0" strokeWidth={2.2} />
          <input ref={box} type="search" enterKeyHint="search" lang={isSigned ? 'en' : undefined} value={wanted} onChange={(event) => ask(event.target.value, isSigned && event.target.value !== '')} aria-label={words.search} placeholder={words.search} />
          {wanted ? (
            <button type="button" onClick={() => ask('')} aria-label={words.clear} className="grid size-12 cursor-pointer place-items-center rounded-full hover:bg-blush">
              <X aria-hidden className="size-6" />
            </button>
          ) : null}
          {!isSigning && (
            <button type="button" onClick={() => setIsSigning(true)} className={`${buttonLook.primary} help-find-sign`}>
              <Hand aria-hidden className="size-5" /> <span>{words.sign}</span>
            </button>
          )}
        </form>
        {isSigning && (
          <HelpSign
            language={language}
            onClose={() => setIsSigning(false)}
            onAsked={(question) => {
              setIsSigning(false)
              ask(question, true)
              box.current?.focus({ preventScroll: true })
            }}
          />
        )}
        <output className="mt-4 block min-h-7 text-center text-body font-medium">
          {isSigned && isLooking && `${words.signed} `}
          {isLooking && many > 0 ? counts[many] : ''}
        </output>
      </div>
      <div className="mx-auto mt-12 grid w-[min(90%,84.375rem)] gap-x-[6%] gap-y-12 lg:mt-16 lg:grid-cols-2">
        {isLooking && many === 0 ? (
          <div className="lg:col-span-2">
            <p className="text-title font-semibold">{words.none}</p>
            <p className="mt-2 text-reading text-ink-quiet">{words.noneFix}</p>
            <button type="button" onClick={() => ask('')} className={`${buttonLook.quiet} mt-6`}>
              {words.clear}
            </button>
          </div>
        ) : (
          groups.map(
            ({ id, name, list }) =>
              list.length > 0 && (
                <section key={id}>
                  <h2 className="border-b border-line pb-4 text-title font-semibold">{name}</h2>
                  {list.map((item) => (
                    <Item key={`${item.id} ${item.id === best && many <= MOST_OPEN}`} item={item} isOpen={(item.id === best && many <= MOST_OPEN) || item.id === sentTo} openName={words.open} />
                  ))}
                </section>
              ),
          )
        )}
      </div>
      {!isLooking && children}
    </>
  )
}
