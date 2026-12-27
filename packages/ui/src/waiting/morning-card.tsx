'use client'

import { Hand } from 'lucide-react'
import { useState } from 'react'
import type { Language } from '@app/core/i18n'
import { type WaitingWords, waitingWords } from '@app/core/i18n/waiting'
import type { Planned } from '@app/core/waiting/contract'
import { aloud, headlineOf } from '@app/core/waiting/morning'
import { Button, TextButton } from '../components/button'
import type { LettersView, Morning } from '../hooks/use-morning'
import { Due } from '../kept/due'

/** More than this and it's a calendar. */
const MOST_PLANNED = 4

type MorningCardProps = {
  morning: Morning
  language: Language
  /** Answered from here, so there's nothing left to press. */
  answered: ReadonlySet<string>
  /** False when Mail wouldn't open it. */
  onAnswer: (letter: string) => Promise<boolean>
  onOpen: (letter: string) => Promise<boolean>
  onSignIt?: (english: string) => void
  onDealtWith?: () => void
  /** The page can look again. What drops from the camera only says what it found. */
  canLook?: boolean
  className?: string
}

/** Who waits for you, what's on, and what you said you'd do: all of it in one look. */
export function MorningCard({ morning, language, answered, onAnswer, onOpen, onSignIt, onDealtWith, canLook = false, className = '' }: MorningCardProps) {
  const words = waitingWords(language)
  const { letters: mail, planned, promises } = morning
  const letters = mail?.letters ?? []
  const waiting = letters.filter(({ wants }) => wants !== null)
  const others = letters.filter(({ wants }) => wants === null)
  const [showsOthers, setShowsOthers] = useState(false)
  const [notOpened, setNotOpened] = useState<string>()
  const go = (id: string, how: (letter: string) => Promise<boolean>) => {
    setNotOpened(undefined)
    void how(id).then((isOpen) => !isOpen && setNotOpened(id), () => setNotOpened(id))
  }
  const headline = headlineOf(mail?.letters, planned, language) ?? (canLook && mail?.letters ? words.headline([], []) : undefined)
  const isOne = waiting.length === 1
  /** The only thing there is says it all, so nothing is said about it first. */
  const isAlone = isOne && letters.length === 1

  const toMe = onSignIt && headline && (
    <TextButton onClick={() => onSignIt(aloud({ letters, planned, promises }))} className="-ml-2">
      <Hand aria-hidden className="size-4.5" /> {words.toMe}
    </TextButton>
  )

  return (
    <section aria-label={words.title} className={className}>
      {headline && !isAlone && (
        <h2 className="text-title font-semibold">
          {headline.split(/(?<=\.) /).map((sentence) => (
            <span key={sentence} className="mr-1.5 inline-block text-pretty">
              {sentence}
            </span>
          ))}
        </h2>
      )}
      {!isAlone && toMe}
      {waiting.length > 0 && (
        <ul className="mt-1 divide-y divide-line">
          {waiting.map(({ id, who, says, wants }) => (
            <li key={id} className={`flex flex-wrap items-center gap-x-5 gap-y-2 ${isAlone ? 'pb-1' : 'py-3.5'}`}>
              <div lang="en" className="min-w-0 grow basis-60">
                <p className={isAlone ? 'text-title font-semibold text-pretty' : 'text-reading font-medium text-pretty'}>{says}</p>
                {wants !== says && <p className="text-body text-pretty text-ink-quiet">{wants}</p>}
                {notOpened === id && <NotOpened words={words} language={language} />}
              </div>
              <Button look={isOne && !answered.has(id) ? 'primary' : 'quiet'} onClick={() => go(id, onAnswer)} aria-label={words.answerTo(who)} className="min-h-11 shrink-0 px-5">
                {words.answer}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {isAlone && toMe}
      {others.length > 0 && (
        <TextButton onClick={() => setShowsOthers(!showsOthers)} aria-expanded={showsOthers} className="-ml-2">
          {words.others([...new Set(others.map(({ who }) => who))])}
        </TextButton>
      )}
      {showsOthers && (
        <ul className="mb-2 grid gap-1">
          {others.map(({ id, says }) => (
            <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-5 text-body">
              <span lang="en" className="min-w-0 grow basis-60 text-pretty">
                {says}
              </span>
              <TextButton onClick={() => go(id, onOpen)}>{words.open}</TextButton>
              {notOpened === id && <NotOpened words={words} language={language} />}
            </li>
          ))}
        </ul>
      )}
      <Today planned={planned} language={language} words={words} hasTitle={letters.length > 0} />
      {promises.length > 0 && <Due lines={promises} language={language} onDealtWith={onDealtWith} className={headline ? 'mt-4' : ''} />}
      {canLook && mail && <Look mail={mail} language={language} words={words} />}
    </section>
  )
}

const NotOpened = ({ words, language }: { words: WaitingWords; language: Language }) => (
  <p role="status" lang={language} className="basis-full text-body text-accent">
    {words.notOpened}
  </p>
)

/** The day, in the order it happens. */
function Today({ planned, language, words, hasTitle }: { planned: readonly Planned[]; language: Language; words: WaitingWords; hasTitle: boolean }) {
  if (planned.length === 0) return null
  const time = new Intl.DateTimeFormat(language, { timeStyle: 'short' })
  const shown = planned.slice(0, MOST_PLANNED)
  return (
    <div className="mt-3">
      {hasTitle && <h3 className="text-body text-ink-quiet">{words.today}</h3>}
      <ul className="mt-1 grid gap-1.5 text-reading">
        {shown.map(({ id, title, time: from, place }) => (
          <li key={id} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3">
            <span className="whitespace-nowrap text-ink-quiet tabular-nums">{from ? time.format(new Date(`2000-01-01T${from}:00`)) : words.allDay}</span>
            <span className="font-medium text-pretty">
              {title}
              {place && <span className="block truncate text-body font-normal text-ink-quiet">{place}</span>}
            </span>
          </li>
        ))}
      </ul>
      {planned.length > shown.length && <p className="mt-1 text-body text-ink-quiet">{words.more(planned.length - shown.length)}</p>}
    </div>
  )
}

/** When it last looked, and a way to look now. */
function Look({ mail: { at, isLooking, trouble, look }, language, words }: { mail: LettersView; language: Language; words: WaitingWords }) {
  return (
    <p className="words-and-links mt-2 min-h-11 text-body text-ink-quiet">
      <output className={isLooking ? 'animate-pulse motion-reduce:animate-none' : ''}>
        {isLooking ? words.looking : trouble ? words.failed[trouble] : at ? words.lookedAt(new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(at)) : ''}
      </output>
      {!isLooking && (
        <TextButton onClick={() => void look(true)} className="text-ink">
          {trouble ? words.again : words.look}
        </TextButton>
      )}
    </p>
  )
}
