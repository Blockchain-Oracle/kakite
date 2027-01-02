// What you say. Word by word while your hands are up. Then it stands there a moment before anybody hears it, and each word turns bright as it's said.
import { TALK } from '@kakite/core/talk/numbers'
import type { Yours } from '@kakite/core/talk/talk'
import { lastOfTheirs } from '@kakite/core/talk/what-stands'
import { Check } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { nameOf, saidBy } from '@kakite/core/talk/people'
import { useFits } from '../parts/fits.ts'
import type { OnStage } from './on-stage.ts'

/** What they said last stays over it, small: that's what you answer. */
export function Before({ on: { now } }: { on: OnStage }) {
  const last = lastOfTheirs(now.lines)
  if (!last) return null
  const who = now.people.length > 1 || last.name ? saidBy(now, last) : undefined
  return (
    <p className="stage-before" dir="auto">
      <b>{who?.person ? nameOf(who.person) : (who?.name ?? 'They')}</b>
      <span>{last.english ?? last.words}</span>
    </p>
  )
}

/** Your own letters, as large as they fit. */
export function YourWords({
  letters,
  children,
  isGone = false,
}: {
  letters: { alone: number; least: number }
  children: ReactNode
  /** Nobody hears it any more. */ isGone?: boolean
}) {
  const box = useFits<HTMLDivElement>(letters.alone, letters.least)
  return (
    <div className="stage-fits" ref={box}>
      <p className="stage-mine" dir="auto" data-gone={isGone ? '' : undefined}>
        {children}
      </p>
    </div>
  )
}

const UNDER: Partial<Record<Yours['is'], (where: string) => string>> = {
  waits: () => 'I say it when they’ve finished.',
  saying: (where) => `Saying it ${where}`,
}
/** Under your words: what happens to them, and the way to stop it. The line over it runs out, and then it's said. */
export function OnItsWay({
  line: { is, holdsMs = TALK.holdsMs.signed },
  hasCamera,
  app,
  stop,
}: {
  line: Yours
  hasCamera: boolean
  /** Only the people in there hear it, and nobody in the room does. */ app?: string | undefined
  stop: () => void
}) {
  const isSaid = is === 'said',
    where = app ? `in ${app}` : 'out loud',
    /** Then your hands can take it back too. */ isSigned = hasCamera && holdsMs === TALK.holdsMs.signed
  return (
    <div className="stage-halt" data-is={is} style={{ '--for': `${holdsMs}ms` } as CSSProperties}>
      <span role="status">
        {isSaid ? (
          <>
            <Check size={20} strokeWidth={3} aria-hidden />
            Said {where}
          </>
        ) : is === 'held' ? (
          isSigned ? (
            'I’m about to say it. Wrong? Just sign it again.'
          ) : (
            'I’m about to say it.'
          )
        ) : (
          UNDER[is]?.(where)
        )}
      </span>
      {!isSaid && (
        <button type="button" onClick={stop}>
          {is === 'saying' ? 'Stop' : 'Don’t say it'}
        </button>
      )}
    </div>
  )
}
/** As far as they've heard it. In another language that's only about. */
export function Heard({ line: { words, theirs, upTo, is } }: { line: Yours }) {
  const heard = is === 'said' ? words.length : theirs ? Math.round((upTo / theirs.length) * words.length) : upTo
  return (
    <>
      <span>{words.slice(0, heard)}</span>
      <i>{words.slice(heard)}</i>
    </>
  )
}
