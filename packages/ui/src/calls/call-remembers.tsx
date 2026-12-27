'use client'

import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { Language } from '@app/core/i18n'
import type { CallWords } from '@app/core/i18n/calls'
import { frameWords } from '@app/core/i18n/frame'
import { memoryWords } from '@app/core/i18n/memory'
import type { Line } from '@app/core/memory/contract'
import { forgetLines, keepLines } from '@app/core/memory/store'
import { TextButton } from '../components/button'
import { useLines, useNeverFrom } from '../hooks/use-memory'
import { LineRow } from '../kept/line-row'

/** What the memory took from this call, where they can put it right. Folded, because the notes say it already. */
export function CallRemembers({ id, language, words }: { id: string; language: Language; words: CallWords }) {
  const lines = (useLines() ?? []).filter(({ from, kind }) => from === id && kind !== 'moment')
  const never = useNeverFrom()
  const says = memoryWords(language)
  const { kept: days } = frameWords(language)
  const [openId, setOpenId] = useState<string>()
  const [gone, setGone] = useState<Line>()
  if (lines.length === 0 && !gone) return null
  return (
    <details className="group mt-7 border-t border-line pt-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-reading font-semibold">
        {words.notes.remembers(lines.length)}
        <ChevronDown aria-hidden className="size-5 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <ul>
        {lines.map((line) => (
          <LineRow
            key={line.id}
            line={line}
            language={language}
            words={says}
            days={days}
            isOpen={openId === line.id}
            onOpen={() => setOpenId(openId === line.id ? undefined : line.id)}
            act={{
              change: (next) => void keepLines([next]),
              forget: (one) => {
                setGone(one)
                void forgetLines([one.id])
              },
              skip: never.skip,
            }}
          />
        ))}
      </ul>
      {gone && (
        <p className="flex items-center gap-1 text-body">
          <output>{says.forgotten}</output>
          <TextButton
            onClick={() => {
              void keepLines([gone])
              setGone(undefined)
            }}
          >
            {says.undo}
          </TextButton>
        </p>
      )}
    </details>
  )
}
