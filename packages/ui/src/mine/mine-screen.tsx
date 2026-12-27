'use client'

import { useState } from 'react'
import type { Language } from '@app/core/i18n'
import { mineWords } from '@app/core/i18n/mine'
import type { Mine } from '@app/core/mine/contract'
import { TextButton } from '../components/button'
import { JobBar } from '../frame/job-bar'
import { isForgetful } from '../hooks/use-kept'
import { keepMine, mineNow, useMine } from '../hooks/use-mine'
import { FixIt } from './fix-it'
import { MoveIt } from './move-it'
import { MyNames } from './my-names'
import { MyShortcuts } from './my-shortcuts'
import { MyWays, type WayKeys } from './my-ways'

type Removed = { what: string; before: Mine }

/** What they taught it. Names stand here as big as they'll stand in a sentence, because that's how you see a wrong letter. */
export function MineScreen({ language, keys }: { language: Language; /** On a Mac each way can have a key. */ keys?: WayKeys }) {
  const words = mineWords(language)
  const mine = useMine()
  const [removed, setRemoved] = useState<Removed>()
  const change = (part: Partial<Mine>) => {
    setRemoved(undefined)
    keepMine({ ...mineNow(), ...part })
  }
  const remove = (what: string, part: Partial<Mine>) => {
    const before = mineNow()
    keepMine({ ...before, ...part })
    setRemoved({ what, before })
  }
  const part = { mine, words, language, onChange: change, onRemove: remove }

  return (
    <div className="max-lg:flex max-lg:min-h-[calc(100dvh-5rem-var(--above))] max-lg:flex-col">
      <div className="mx-auto w-full max-w-[56rem] pb-10">
        <h1 className="pt-4 text-title font-semibold lg:pt-8">{words.title}</h1>
        <output className="words-and-links mt-1 min-h-11 text-body text-ink-quiet">
          {removed ? (
            <>
              <span className="min-w-0 truncate text-ink">{words.removed(removed.what)}</span>
              <TextButton
                onClick={() => {
                  keepMine(removed.before)
                  setRemoved(undefined)
                }}
              >
                {words.undo}
              </TextButton>
            </>
          ) : (
            <span className="text-pretty">{isForgetful() ? words.notKept : words.where}</span>
          )}
        </output>
        <MyNames {...part} />
        <MyShortcuts {...part} />
        <MyWays {...part} keys={keys} />
        <FixIt words={words} canSend={keys !== undefined} />
        <MoveIt words={words.move} />
      </div>
      <div className="thumb-rest z-20 lg:hidden">
        <JobBar />
      </div>
    </div>
  )
}
