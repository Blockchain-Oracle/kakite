'use client'

import { Check } from 'lucide-react'
import { useState } from 'react'
import type { Language } from '@app/core/i18n'
import { memoryWords } from '@app/core/i18n/memory'
import type { Line } from '@app/core/memory/contract'
import { dayAfter } from '@app/core/memory/days'
import { keepLines } from '@app/core/memory/store'
import { TextButton } from '../components/button'
import { useToday } from '../hooks/use-today'
import { dayAhead } from './days'

type DueProps = { /** As they were when it opened, so nothing moves under the finger. */ lines: readonly Line[]; language: Language; onDealtWith?: () => void; className?: string }

/** Whose promise they are: yours, something somebody asked of you, or some of each. */
function saysDue(lines: readonly Line[], today: string, language: Language) {
  const words = memoryWords(language)
  const asked = lines.filter(({ said }) => said === 'them').length
  if (asked > 0 && asked < lines.length) return words.forToday
  const [{ day } = {}] = lines
  const isLate = day !== undefined && lines.every((line) => line.day !== undefined && line.day < today)
  if (isLate) return (asked > 0 ? words.overdueAsked : words.overdue)(dayAhead(day, language))
  return asked > 0 ? words.dueAsked : words.due
}

/** What you said you'd do, on the day. Ticked off, or moved to tomorrow. */
export function Due({ lines: first, language, onDealtWith, className = '' }: DueProps) {
  const words = memoryWords(language)
  const [lines] = useState(first)
  const [dealtWith, setDealtWith] = useState<Readonly<Record<string, 'done' | 'tomorrow'>>>({})
  const today = useToday()

  const deal = (line: Line, how?: 'done' | 'tomorrow') => {
    const { [line.id]: _, ...rest } = dealtWith
    const next = how ? { ...rest, [line.id]: how } : rest
    setDealtWith(next)
    void keepLines([{ ...line, done: how === 'done' ? Date.now() : undefined, day: how === 'tomorrow' ? dayAfter(today, 1) : line.day }])
    if (lines.every(({ id }) => id in next)) onDealtWith?.()
  }

  return (
    <section aria-label={words.toDo} className={className}>
      <h2 className="text-body text-ink-quiet">{saysDue(lines, today, language)}</h2>
      <ul>
        {lines.map((line) => {
          const how = dealtWith[line.id]
          return (
            <li key={line.id} className="known items-center!" data-done={how === 'done'}>
              <button type="button" role="checkbox" aria-checked={how === 'done'} aria-label={`${words.done}: ${line.text}`} onClick={() => deal(line, how === 'done' ? undefined : 'done')} className="known-check">
                <span>
                  <Check aria-hidden strokeWidth={3.5} />
                </span>
              </button>
              <p className="min-w-0 grow py-3">
                <span lang="en" className="known-text">
                  {line.text}
                </span>
              </p>
              {how !== 'done' && (
                <TextButton onClick={() => deal(line, how === 'tomorrow' ? undefined : 'tomorrow')} aria-pressed={how === 'tomorrow'} className={how === 'tomorrow' ? 'text-accent' : ''}>
                  {how === 'tomorrow' ? words.undo : words.tomorrow}
                </TextButton>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
