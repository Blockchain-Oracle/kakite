'use client'

import { PARTS_AT_ONCE, PART_TAKES } from '@app/core/constants/videos'
import type { Language } from '@app/core/i18n'
import type { SigningWords } from '@app/core/i18n/signing'
import type { VideoWords } from '@app/core/i18n/videos'
import { factsIn } from '@app/core/signing/compare'
import type { Passage } from '@app/core/signing/passage'
import type { DeskNow } from '@app/core/videos/desk'
import type { Line } from '@app/core/videos/lines'
import { TextButton } from '../components/button'
import { FactList } from '../signing/notices'

const atMidnight = (language: Language) => new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(new Date().setUTCHours(24, 0, 0, 0))
const waitFor = (seconds: number) => PART_TAKES.startS + Math.ceil(seconds / PART_TAKES.filmS / PARTS_AT_ONCE) * PART_TAKES.waitS

type PickSheetProps = { name: string; range: Passage; /** Seconds of reading left today, if that's less than the video. */ left?: number; hasReadFacts: boolean; words: VideoWords; signing: SigningWords }

/** Before anything is sent: how long it takes, what leaves the device and where it goes. */
export function PickSheet({ name, range, left, hasReadFacts, words: { pick }, signing }: PickSheetProps) {
  const seconds = range.to - range.from
  return (
    <>
      <p className="truncate text-body text-ink-quiet">{name}</p>
      <h1 className="mt-1 text-title font-semibold text-balance">{pick.title}</h1>
      <output className="mt-4 block text-reading text-pretty">{pick.takes(seconds, waitFor(seconds))}</output>
      {left !== undefined && <p className="mt-3 text-reading text-pretty">{pick.left(left)}</p>}
      <p className="mt-3 text-body text-pretty text-ink-quiet">
        {pick.drag} {pick.leaves}
      </p>
      {!hasReadFacts && (
        <div className="mt-7 grid gap-3">
          <h2 className="text-reading font-semibold">{signing.facts.title}</h2>
          <FactList words={signing} />
        </div>
      )}
    </>
  )
}

/** One line on how reading is going, and what to do if it isn't. */
export function Progress({ now, language, words, onShow }: { now: DeskNow; language: Language; words: VideoWords; onShow: (line: Line) => void }) {
  const { video, isGoing, isChecking, isWaiting, held, isKept } = now
  const { going } = words
  if (!video) return null
  const read = video.parts.filter(({ state }) => state === 'read' || state === 'failed').length
  const isOver = video.isLooked && read === video.parts.length
  const doubts = video.lines.filter(({ other }) => other)
  const says = () => {
    if (held) {
      const isDay = held === 'your-day-used' || held === 'day-used'
      return `${words.held[isDay || held === 'other-tab' ? held : 'other']} ${isDay ? words.startsAgain(atMidnight(language)) : ''}`
    }
    if (isWaiting) return going.waiting
    if (!isGoing && isOver) return doubts.length > 0 ? words.lines.doubts(doubts.length) : isChecking ? words.lines.checking : video.lines.some(({ text }) => factsIn(text).length > 0) ? words.lines.check : words.lines.allRead
    if (!isGoing) return going.stopped
    if (video.parts.length === 0) return going.looking
    return video.isLooked ? going.reading(read, video.parts.length) : going.more(read)
  }
  return (
    <div className="mb-3 text-body text-pretty">
      <output className={`block ${isGoing ? 'font-semibold' : ''}`}>{says()}</output>
      {!isGoing && !held && isOver && doubts[0] && <TextButton onClick={() => doubts[0] && onShow(doubts[0])} className="-ml-2">{words.lines.show}</TextButton>}
      {isGoing && !isWaiting && <p className="text-ink-quiet">{isKept ? going.away : going.notKept}</p>}
    </div>
  )
}

export const isDone = ({ video, isGoing }: DeskNow) => !isGoing && video !== undefined && video.isLooked && video.parts.every(({ state }) => state === 'read' || state === 'failed')
