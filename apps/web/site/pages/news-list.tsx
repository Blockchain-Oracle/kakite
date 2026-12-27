'use client'

import { useState } from 'react'
import { PickOne } from '@app/ui/components/pick-one'
import type { SiteWords } from './words'

type Item = { on: 'both' | 'web' | 'mac'; name: string; body: string }
type NewsListProps = { releases: readonly { id: string; day: string; name: string; body: string; items: readonly Item[] }[]; words: Pick<SiteWords['news'], 'title' | 'all' | 'web' | 'mac'> }

/** What changed, newest first. The date stays in view while you read what came with it. */
export function NewsList({ releases, words }: NewsListProps) {
  const [on, setOn] = useState<'all' | 'web' | 'mac'>('all')
  /** With one kind of news there's nothing to choose. */
  const hasBoth = releases.some(({ items }) => items.some((item) => item.on === 'mac'))
  const fits = (item: Item) => on === 'all' || item.on === 'both' || item.on === on
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-7 pt-32 pb-14 lg:pt-40 lg:pb-20">
        <h1 className="text-section font-[640]">{words.title}</h1>
        {hasBoth && <PickOne
          label={words.title}
          options={[
            { id: 'all', name: words.all },
            { id: 'web', name: words.web },
            { id: 'mac', name: words.mac },
          ]}
          value={on}
          onPick={setOn}
        />}
      </div>
      {releases.map(({ id, day, name, body, items }) => (
        <article key={id} className="news-day">
          <header>
            <p className="text-body font-medium">{day}</p>
            <h2 className="mt-1.5 text-title font-semibold">{name}</h2>
            <p className="mt-3 max-w-[22em] text-reading text-pretty text-ink-quiet">{body}</p>
          </header>
          <ul className="news-items">
            {items.filter(fits).map((item) => (
              <li key={item.name}>
                <h3 className="text-card font-semibold">{item.name}</h3>
                {item.on !== 'both' && <span className="text-body text-ink-quiet lg:text-right">{words[item.on]}</span>}
                <p className="max-w-[38rem] text-reading text-pretty text-ink-quiet">{item.body}</p>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </>
  )
}
