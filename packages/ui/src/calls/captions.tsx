'use client'

import { ArrowDown } from 'lucide-react'
import { memo, type UIEvent, useEffect, useRef, useState } from 'react'
import { type Said, type Theirs, cutLastWord, inBlocks } from '@app/core/calls/said'
import type { CallWords } from '@app/core/i18n/calls'
import { markFacts } from '@app/core/signing/marks'
import { Button } from '../components/button'

/** Nearer to the end than this counts as being at the end. */
const AT_THE_END = 40
/** A screen reader hears the last few finished sentences, never one that's still changing. */
const SPOKEN = 3

/** Names, days, times and amounts stand out here as they do everywhere else. */
export const Facts = ({ text }: { text: string }) => markFacts(text).map(({ text: piece, marked }, i) => (marked ? <b key={i} className="font-bold">{piece}</b> : piece))

type SentenceProps = { line: Theirs; /** She's signing this one. */ isPart?: boolean; onPress?: (id: string) => void }
const Sentence = ({ line, isPart, onPress }: SentenceProps) => {
  const [sure, maybe] = cutLastWord(line)
  const says = (
    <>
      <Facts text={sure} />
      {maybe && <span className="text-field">{maybe}</span>}
    </>
  )
  if (!onPress) return <span>{says} </span>
  const press = () => onPress(line.id)
  return (
    <>
      {/* A real button can't run on over the end of a line. */}
      <span role="button" tabIndex={0} aria-current={isPart || undefined} onClick={press} onKeyDown={(event) => event.key === 'Enter' && press()} className="captions-line">
        {says}
      </span>{' '}
    </>
  )
}

type ParagraphProps = { lines: readonly Theirs[]; isNow: boolean; part?: readonly string[]; onPress?: (id: string) => void }
const Paragraph = memo(
  ({ lines, isNow, part, onPress }: ParagraphProps) => (
    <p className={`transition-colors duration-500 ${isNow ? 'text-ink' : 'text-ink-quiet'}`}>
      {lines.map((line) => (
        <Sentence key={line.id} line={line} isPart={part?.includes(line.id)} onPress={onPress} />
      ))}
    </p>
  ),
  // By what's in it: every new word brings a new list, and in a Mac's window a new copy of everything. After two hours,
  // drawing every old sentence again for each word froze a slow phone for half a second at a time.
  (a, b) => a.isNow === b.isNow && a.part === b.part && a.lines.length === b.lines.length && a.lines.every(({ text, isOpen }, i) => text === b.lines[i]?.text && isOpen === b.lines[i]?.isOpen),
)

/** Their own answers, on the pink that always means their signing. */
export const Yours = ({ how, text }: { how: string; text: string }) => (
  <p className="w-fit max-w-full rounded-card bg-studio px-4 py-2.5 text-ink">
    <span className="block text-small font-normal text-ink-quiet">{how}</span>
    {text}
  </p>
)

export const Gap = ({ children }: { children: string }) => (
  <p className="flex items-center gap-3 text-small font-normal text-ink-quiet before:h-px before:w-6 before:bg-field after:h-px after:grow after:bg-line">{children}</p>
)

type CaptionsProps = {
  said: readonly Said[]
  words: CallWords
  /** Any line can be pressed, and these are the ones she's signing. What a press does may not depend on what's been said: an old line isn't drawn again for that. */
  onPress?: (id: string) => void
  part?: readonly string[]
  className?: string
}

/** What they say, growing from the bottom. The newest is dark, and older words go quiet as they rise. */
export function Captions({ said, words, onPress, part, className = '' }: CaptionsProps) {
  const box = useRef<HTMLDivElement>(null)
  const inside = useRef<HTMLDivElement>(null)
  const wasAt = useRef(0)
  const [isBack, setIsBack] = useState(false)
  const blocks = inBlocks(said)
  const now = blocks.findLast(({ by }) => by === 'them')?.id
  const finished = said.filter((one): one is Theirs => one.by === 'them' && !one.isOpen).slice(-SPOKEN)

  const toNow = () => {
    setIsBack(false)
    box.current?.scrollTo({ top: box.current.scrollHeight })
  }
  // Only their own scrolling up lets go of the end. New words never pull them back down.
  const onScroll = ({ currentTarget: { scrollTop, scrollHeight, clientHeight } }: UIEvent<HTMLDivElement>) => {
    if (scrollHeight - scrollTop - clientHeight < AT_THE_END) setIsBack(false)
    else if (scrollTop < wasAt.current) setIsBack(true)
    wasAt.current = scrollTop
  }
  useEffect(() => {
    const [roll, all] = [box.current, inside.current]
    if (isBack || !roll || !all) return
    const watch = new ResizeObserver(() => roll.scrollTo({ top: roll.scrollHeight }))
    watch.observe(all)
    watch.observe(roll)
    return () => watch.disconnect()
  }, [isBack])

  return (
    <div className={`captions ${className}`}>
      <div ref={box} onScroll={onScroll} role="group" aria-label={words.notes.every} className="captions-roll">
        <div ref={inside} lang="en" className="captions-words">
          {blocks.map((block) =>
            block.by === 'gap' ? (
              <Gap key={block.id}>{words.gap(block.to === undefined ? undefined : Math.max(1, Math.round((block.to - block.at) / 1_000)))}</Gap>
            ) : block.by === 'you' ? (
              <Yours key={block.id} how={words.yours.how[block.line.how === 'said' ? 'said' : 'copied']} text={block.line.text} />
            ) : (
              <Paragraph key={block.id} lines={block.lines} isNow={block.id === now} part={part} onPress={onPress} />
            ),
          )}
        </div>
      </div>
      <div role="log" lang="en" className="sr-only">
        {finished.map(({ id, text }) => (
          <p key={id}>{text}</p>
        ))}
      </div>
      {isBack && (
        <Button look="quiet" onClick={toNow} className="absolute bottom-2 left-1/2 -translate-x-1/2 animate-arrive">
          <ArrowDown aria-hidden className="size-5" /> {words.toNow}
        </Button>
      )}
    </div>
  )
}
