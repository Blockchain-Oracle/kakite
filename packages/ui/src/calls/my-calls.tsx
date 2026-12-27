'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { type KeptCall, keepCall, removeCall } from '@app/core/calls/store'
import type { Language } from '@app/core/i18n'
import type { CallWords } from '@app/core/i18n/calls'
import { asWatched } from '@app/core/i18n/watching'
import { TextButton } from '../components/button'

type MyCallsProps = { calls: KeptCall[]; removed?: KeptCall; onRemoved: (call?: KeptCall) => void; language: Language; words: CallWords; onOpen: (call: KeptCall) => void }

/** The ones from before, on this device. */
export function MyCalls({ calls, removed, onRemoved, language, words, onOpen }: MyCallsProps) {
  const [isAll, setIsAll] = useState(false)
  const when = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  if (calls.length === 0 && !removed) return null
  const shown = isAll ? calls : calls.slice(0, FIRST)
  return (
    <section aria-labelledby="my-calls" className="mt-8">
      <h2 id="my-calls" className="text-reading font-semibold">
        {words.mine.title}
      </h2>
      <p className="text-body text-ink-quiet">{words.notes.where}</p>
      {removed && (
        <p className="mt-2 flex items-center gap-1 text-body">
          <output>{words.mine.removed}</output>
          <TextButton
            onClick={() => {
              void keepCall(removed)
              onRemoved(undefined)
            }}
          >
            {words.mine.undo}
          </TextButton>
        </p>
      )}
      <ul className="mt-3 -mx-2 grid gap-1">
        {shown.map((call) => {
          const name = call.notes?.title ?? (call.isWatched ? asWatched(words, language) : words).notes.ended
          return (
            <li key={call.id} className="flex min-w-0 items-center gap-1 rounded-card transition-colors duration-touch hover:bg-blush">
              <button type="button" onClick={() => onOpen(call)} className="min-w-0 grow cursor-pointer px-3 py-2.5 text-left">
                <span className="block truncate text-body font-semibold">{name}</span>
                <span className="block text-small text-ink-quiet">
                  {when.format(call.at)} · {words.notes.minutes(call.seconds)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemoved(call)
                  void removeCall(call.id)
                }}
                aria-label={`${words.mine.remove}: ${name}`}
                title={words.mine.remove}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink-quiet hover:bg-studio hover:text-ink"
              >
                <Trash2 aria-hidden className="size-5" />
              </button>
            </li>
          )
        })}
      </ul>
      {calls.length > FIRST && !isAll && (
        <TextButton onClick={() => setIsAll(true)} className="mt-1 -ml-2">
          {words.mine.all(calls.length)}
        </TextButton>
      )}
    </section>
  )
}
const FIRST = 4
