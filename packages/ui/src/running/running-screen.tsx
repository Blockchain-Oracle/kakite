'use client'

import { Check, CircleDashed, CircleSlash, Minus } from 'lucide-react'
import { sitePath, TELL_US } from '@app/core/constants/site'
import type { Language } from '@app/core/i18n'
import { frameWords } from '@app/core/i18n/frame'
import { lineOf, partNow, PARTS, runningWords } from '@app/core/i18n/running'
import type { Running } from '@app/core/signing/contract'
import { textButtonLook } from '../components/button'
import { Quiet } from '../components/group'
import { JobBar } from '../frame/job-bar'
import { useIsOffline, useRunning } from '../hooks/use-running'

const OFFLINE: Running = { server: 'down', signing: 'down', writing: 'down' }

/** Every thing it does: whether that works right now, and what you can still do if it doesn't. */
export function RunningScreen({ language }: { language: Language }) {
  const words = runningWords(language)
  const { jobs, titles } = frameWords(language)
  const heard = useRunning()
  const isOffline = useIsOffline()
  const now = isOffline ? OFFLINE : heard
  const names = { ...jobs, kept: titles.kept }
  const marks = {
    up: { Icon: Check, name: words.works, colour: 'text-ink' },
    part: { Icon: Minus, name: words.part, colour: 'text-accent' },
    used: { Icon: CircleSlash, name: words.used, colour: 'text-accent' },
    down: { Icon: CircleSlash, name: words.isDown, colour: 'text-accent' },
    unknown: { Icon: CircleDashed, name: words.unknown, colour: 'text-ink-quiet' },
  }
  const isUnsure = now?.signing === 'unknown' || now?.writing === 'unknown'
  return (
    <article className="mx-auto max-w-[44rem] pt-6 max-lg:flex max-lg:min-h-[calc(100dvh-5rem-var(--above))] max-lg:flex-col lg:pt-12">
      <h1 className="text-section font-[640]">{words.title}</h1>
      <output className="mt-3 block min-h-7 text-reading text-pretty text-ink-quiet">{!now ? words.looking : lineOf(words, now, isOffline) ? words.some : isUnsure ? words.unsure : words.all}</output>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {PARTS.map((part) => {
          const { how, says } = now ? { says: undefined, ...partNow(words, part, now) } : { how: undefined, says: undefined }
          const mark = how && marks[how]
          return (
            <li key={part} className="flex min-h-18 items-center justify-between gap-x-6 gap-y-1 py-3.5 text-body font-medium max-[23rem]:flex-col max-[23rem]:items-start">
              <span className="text-pretty">
                {names[part]}
                {says && <Quiet>{says}</Quiet>}
              </span>
              {mark && (
                <span className={`flex shrink-0 items-center gap-2 font-semibold ${mark.colour}`}>
                  <mark.Icon aria-hidden className="size-[1.15em]" strokeWidth={2.4} /> {mark.name}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-5 text-body text-pretty text-ink-quiet">{words.makers}</p>
      <p className="mt-4 -ml-2 flex flex-wrap gap-x-3">
        <a href={sitePath(language, 'help')} className={textButtonLook}>
          {words.help}
        </a>
        <a href={TELL_US} target="_blank" rel="noreferrer" className={textButtonLook}>
          {words.tell}
        </a>
      </p>
      <div className="thumb-rest z-20 lg:hidden">
        <JobBar />
      </div>
    </article>
  )
}
