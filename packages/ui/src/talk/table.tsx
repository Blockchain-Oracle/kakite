// The table you both sit at. What's been said lies on it, the newest on top, because that's where your eyes are.
import { nameOf, saidBy } from '@kakite/core/talk/people'
import type { Line, Talk, TalkNow } from '@kakite/core/talk/talk'
import { Hand, Volume2 } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { LOST_NOT, whyMissed } from '../frame/talk-people.tsx'
import { useNotTaken } from '../frame/talk-words.tsx'
import { big } from '../data/phrases.ts'
import { Drop } from '../parts/menu.tsx'
import type { Laid } from './beside.ts'

const nameIn = (now: TalkNow, line: Line) => {
  if (line.by === 'you') return 'You'
  const its = now.people.length > 1 || line.name ? saidBy(now, line) : undefined
  return its?.person ? nameOf(its.person) : (its?.name ?? 'They')
}

export function Table({
  talk,
  now,
  laid,
  whoSaid,
}: {
  talk: Talk
  now: TalkNow
  laid: readonly Laid[]
  /** Who said this, when that can be put right. */ whoSaid?: ((line: Line) => void) | undefined
}) {
  const box = useRef<HTMLDivElement>(null),
    { isForgetting, lines } = now
  useNotTaken(box, isForgetting || lines.some(talk.isUnkept))
  useMakesRoom(box, laid[0]?.line.id)
  return (
    <div className="laid" ref={box} data-unkept={isForgetting ? '' : undefined}>
      {isForgetting && <p className="laid-none">Nothing from this talk is written down.</p>}
      {laid.length > 0 && (
        <ol aria-label="What was said">
          {laid.map(({ line, words }) => (
            <li key={line.id} data-unkept={talk.isUnkept(line) ? '' : undefined}>
              <b>{nameIn(now, line)}</b>
              <Paper talk={talk} line={line} words={words} whoSaid={whoSaid} />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** Press a sentence, and there's what can be done with it. */
function Paper({
  talk,
  line,
  words,
  whoSaid,
}: {
  talk: Talk
  line: Line
  words: string
  whoSaid?: ((line: Line) => void) | undefined
}) {
  const isTheirs = line.by === 'them',
    small = isTheirs ? (line.english ? line.words : undefined) : line.theirs,
    says = isTheirs ? (line.english ?? words) : words
  return (
    <Drop
      side="bottom"
      align="start"
      trigger={
        <button type="button" className="laid-words" dir="auto">
          <span>
            {says}
            {small && <small>{small}</small>}
          </span>
          {isTheirs ? <Hand size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}
        </button>
      }
      items={
        isTheirs
          ? [
              { says: 'Sign it again', does: () => talk.signAgain(line.id) },
              { says: 'Ask them to say it again', does: () => talk.otherwise(line.id) },
              whoSaid && talk.canFix(line.id) ? { says: 'Who said this?', does: () => whoSaid(line) } : undefined,
            ]
          : [
              { says: 'Say it again', does: () => talk.sayAgain(line.id) },
              {
                says: 'Show it large',
                does: () => big.set({ words: line.theirs ?? line.words, again: () => talk.sayAgain(line.id) }),
              },
            ]
      }
    />
  )
}

/** A new sentence comes down on top, and the others move down to make room. */
function useMakesRoom(box: { current: HTMLElement | null }, newest: string | undefined) {
  const last = useRef(newest)
  useLayoutEffect(() => {
    const was = last.current
    last.current = newest
    const all = [...(box.current?.querySelectorAll<HTMLElement>('li') ?? [])],
      first = all[0]
    if (!first || !newest || was === newest || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    box.current?.scrollTo({ top: 0 })
    const ease = getComputedStyle(first).getPropertyValue('--spring')
    first.animate(
      [
        { opacity: 0, transform: 'translateY(-26px) scale(1.12)' },
        { opacity: 1, transform: 'none' },
      ],
      {
        duration: 440,
        easing: ease,
      },
    )
    for (const one of all.slice(1))
      one.animate([{ transform: `translateY(-${first.offsetHeight}px)` }, { transform: 'none' }], {
        duration: 460,
        easing: ease,
      })
  }, [box, newest])
}

/** The same table, but it shows what they missed: first what mattered, which is signed, and then all of it in the order it was said. */
export function Missed({ talk, now }: { talk: Talk; now: TalkNow }): ReactNode {
  const { missed, isForgetting, lines } = now
  if (!missed) return null
  const all = lines.filter((one) => one.by === 'them' && !one.isDraft && one.at >= missed.since)
  return (
    <div className="laid" data-missed="">
      <h2>What you missed</h2>
      <p className="laid-top" role="status">
        {missed.is === 'here'
          ? missed.words
          : missed.is === 'reading'
            ? 'One moment'
            : whyMissed({ why: missed.why, isForgetting })}
      </p>
      {missed.is === 'here' && missed.lostNot && <p className="laid-none">{LOST_NOT}</p>}
      {missed.is === 'not' && missed.why && (
        <div className="gap">
          <button type="button" className="btn" onClick={talk.missed}>
            Try again
          </button>
          <button type="button" className="btn plain" onClick={talk.lastWords}>
            Sign the last words
          </button>
        </div>
      )}
      <ol>
        {all.map((line) => (
          <li key={line.id}>
            <b>{nameIn(now, line)}</b>
            <span dir="auto">{line.words}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
