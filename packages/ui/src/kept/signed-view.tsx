'use client'

import { type ReactNode, useEffect } from 'react'
import type { Language } from '@app/core/i18n'
import type { FrameWords } from '@app/core/i18n/frame'
import type { KeptTurn } from '@app/core/kept/store'
import { dayName, dayStart } from './days'
import { KeptRow } from './kept-row'

type SignedViewProps = {
  turns: readonly KeptTurn[]
  language: Language
  words: FrameWords['kept']
  openId?: string
  onOpen: (id?: string) => void
  onRemove: (turn: KeptTurn) => void
}

/** Everything you signed, found by sight: a picture of you and the line your hands drew. */
export function SignedView({ turns, language, words, openId, onOpen, onRemove }: SignedViewProps) {
  // Two readings that don't match wait at the top until someone picks.
  const waiting = turns.filter(({ other }) => other !== undefined)
  const days = Map.groupBy(turns.filter(({ other }) => other === undefined), ({ at }) => dayStart(at))

  // Opened from a line it's remembered by, it may be far down.
  useEffect(() => {
    if (openId) document.getElementById(openId)?.scrollIntoView({ block: 'nearest' })
  }, [openId])

  const row = (turn: KeptTurn) => (
    <KeptRow key={turn.id} turn={turn} language={language} words={words} isOpen={openId === turn.id} onOpen={() => onOpen(openId === turn.id ? undefined : turn.id)} onRemove={() => onRemove(turn)} />
  )
  return (
    <>
      {waiting.length > 0 && <Day name={words.needsYou}>{waiting.map(row)}</Day>}
      {[...days].map(([day, list]) => (
        <Day key={day} name={dayName(day, language, words)}>
          {list.map(row)}
        </Day>
      ))}
    </>
  )
}

const Day = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name} className="mt-6 first-of-type:mt-2">
    <h2 className="sticky top-[calc(3.5rem+var(--above))] z-10 bg-white/95 py-2 text-body font-semibold text-ink-quiet first-letter:uppercase">{name}</h2>
    <ul>{children}</ul>
  </section>
)
