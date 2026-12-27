'use client'

import { Hand } from 'lucide-react'
import type { CallNow } from '@app/core/calls/desk'
import type { WatchingWords } from '@app/core/i18n/watching'
import { Button, TextButton } from '../components/button'
import type { Watching } from '../hooks/use-watching'

type PartKeyProps = { watching: Watching; words: WatchingWords; /** The key on their keyboard that does the same. */ caps?: string; className?: string }

/** One key: she signs what was just said, and stops. */
export const PartKey = ({ watching: { part, canSign, turn }, words, caps, className = '' }: PartKeyProps) => (
  <Button look={part ? 'quiet' : 'primary'} onClick={turn} disabled={!part && !canSign} className={className}>
    {!part && <Hand aria-hidden className="size-5 max-sm:hidden" />}
    {part ? words.stopHer : words.signPart}
    {caps && <kbd className="rounded-md border border-current/40 px-1.5 py-0.5 font-sans text-small font-medium">{caps}</kbd>}
  </Button>
)

type KeepWordsProps = { now: Pick<CallNow, 'isKept' | 'said'>; words: WatchingWords; onKeep: () => void }

/** Nothing of a video is kept unless they say so. */
export const KeepWords = ({ now: { isKept, said }, words, onKeep }: KeepWordsProps) =>
  isKept ? (
    <output className="px-2 text-body text-ink-quiet">{words.isKept}</output>
  ) : (
    <TextButton onClick={onKeep} disabled={said.length === 0}>
      {words.keep}
    </TextButton>
  )
