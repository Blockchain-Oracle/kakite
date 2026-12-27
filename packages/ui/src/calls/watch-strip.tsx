'use client'

import type { CallNow } from '@app/core/calls/desk'
import type { CallWords } from '@app/core/i18n/calls'
import type { WatchingWords } from '@app/core/i18n/watching'
import type { Teller } from '../hooks/use-teller'
import type { Watching } from '../hooks/use-watching'
import { Signing } from '../reading/signing'
import { CallHead, NoWordsYet, Voice } from './call-parts'
import { Captions } from './captions'
import { KeepWords, PartKey } from './watch-keys'

type WatchStripProps = {
  now: CallNow
  watching: Watching
  /** Whoever signs a part of it. */
  teller: Teller
  level: () => number | undefined
  words: CallWords
  says: WatchingWords
  caps?: string
  /** Under a Mac's camera, where the strip above already says that it's listening. */
  isInPanel?: boolean
  onKeep: () => void
  onEnd: () => void
}

/** Captions for whatever is playing, in a small space. Any line of them can be signed. */
export function WatchStrip({ now, watching, teller: { view, ended }, level, words, says, caps, isInPanel = false, onKeep, onEnd }: WatchStripProps) {
  const { part, isNew, canSign, signPart } = watching
  const isShown = isNew && canSign
  return (
    <div className="call-strip" data-panel={isInPanel} data-picture={part !== undefined}>
      {!isInPanel && <CallHead now={now} words={words} onEnd={onEnd} />}
      <div className="call-strip-talk">
        {part && (
          <div className="call-strip-picture">
            <Signing film={view.film} take={view.take} isPlaying={view.phase === 'signing'} label={words.start.signer} says={view.phase === 'waiting' ? words.oneMoment : undefined} onEnded={ended} className="size-full" />
          </div>
        )}
        {now.said.length === 0 ? <NoWordsYet now={now} words={words} /> : <Captions said={now.said} words={words} part={part} onPress={signPart} className="min-w-0 flex-1" />}
      </div>
      <Voice now={now} level={level} words={words}>
        {isShown && !isInPanel && <p className="text-body text-ink-quiet">{says.anyLine}</p>}
      </Voice>
      <div className="flex flex-none flex-wrap items-center gap-2">
        <PartKey watching={watching} words={says} caps={caps} className="min-h-12 px-5" />
        {isShown && isInPanel && <p className="px-1 text-body text-ink-quiet">{says.orPress}</p>}
        <span className="ml-auto">
          <KeepWords now={now} words={says} onKeep={onKeep} />
        </span>
      </div>
    </div>
  )
}
