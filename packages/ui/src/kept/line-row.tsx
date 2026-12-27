'use client'

import { Check } from 'lucide-react'
import { useState } from 'react'
import type { Language } from '@app/core/i18n'
import type { FrameWords } from '@app/core/i18n/frame'
import type { MemoryWords } from '@app/core/i18n/memory'
import type { Line } from '@app/core/memory/contract'
import { dayOf } from '@app/core/memory/find'
import { Button, TextButton } from '../components/button'
import { dayAhead, dayName } from './days'

export type LineAct = {
  change: (line: Line) => void
  forget: (line: Line) => void
  /** Keeps out of that app from now on. */
  skip: (app: string) => void
  /** The sentence it came from, where that's still here. */
  see?: (from: string) => void
}

export type LineRowProps = {
  line: Line
  language: Language
  words: MemoryWords
  days: Pick<FrameWords['kept'], 'today' | 'yesterday'>
  isOpen: boolean
  onOpen: () => void
  act: LineAct
}

/** One line of what it knows. Pressed, it says where that's from and lets them put it right. */
export function LineRow({ line, language, words, days, isOpen, onOpen, act }: LineRowProps) {
  const { kind, text, who, said, at, where, day, time, done } = line
  const [fixed, setFixed] = useState<string>()
  const [name] = who
  const from = [dayName(at, language, days), where, said === 'them' ? words.theirWords(name) : undefined].filter(Boolean).join(' · ')
  /** What happened has a day too: the one it happened on. */
  const when = day ?? (kind === 'moment' ? dayOf(at) : undefined)
  const save = () => {
    const next = fixed?.trim()
    if (next && next !== text) act.change({ ...line, text: next, said: 'you', isTheirs: true })
    setFixed(undefined)
  }

  return (
    <li className="known" data-open={isOpen && fixed === undefined} data-done={done !== undefined}>
      {kind === 'promise' && (
        <button type="button" role="checkbox" aria-checked={done !== undefined} aria-label={`${words.done}: ${text}`} onClick={() => act.change({ ...line, done: done === undefined ? Date.now() : undefined })} className="known-check">
          <span>
            <Check aria-hidden strokeWidth={3.5} />
          </span>
        </button>
      )}
      <div className="min-w-0 grow">
        {fixed === undefined ? (
          <button type="button" aria-expanded={isOpen} onClick={onOpen} className="known-row">
            <span className="min-w-0">
              {kind === 'manner' && name && <span className="block text-body text-ink-quiet">{words.manner(name)}</span>}
              <span lang="en" className="known-text">
                {text}
              </span>
            </span>
            {when && <time dateTime={when}>{dayAhead(when, language, day && time)}</time>}
          </button>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              save()
            }}
            className="grid gap-3 py-3"
          >
            <textarea ref={focusAtEnd} lang="en" aria-label={words.fix} value={fixed} onChange={(event) => setFixed(event.target.value)} className="field-sizing-content w-full resize-none rounded-card bg-blush px-4 py-3 text-reading font-medium outline-offset-0" />
            <span className="flex flex-wrap items-center gap-x-3">
              <Button look="primary" type="submit" className="min-w-28">
                {words.save}
              </Button>
              <TextButton onClick={() => setFixed(undefined)}>{words.cancel}</TextButton>
            </span>
          </form>
        )}
        <div className="known-more" inert={!isOpen || fixed !== undefined}>
          <div className="min-h-0 overflow-clip">
            <p className="text-body text-ink-quiet">{from}</p>
            <div className="-mx-2 flex flex-wrap gap-x-2 pb-3">
              <TextButton onClick={() => setFixed(text)}>{words.fix}</TextButton>
              <TextButton onClick={() => act.forget(line)}>{words.forget}</TextButton>
              {act.see && <TextButton onClick={() => act.see?.(line.from)}>{words.seeIt}</TextButton>}
              {where && <TextButton onClick={() => act.skip(where)}>{words.neverFrom(where)}</TextButton>}
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}

const focusAtEnd = (box: HTMLTextAreaElement | null) => {
  box?.focus()
  box?.setSelectionRange(box.value.length, box.value.length)
}
