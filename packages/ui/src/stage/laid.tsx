// What was said last, under the faces. The newest is on top, because that's where your eyes are.
import { nameOf, saidBy } from '@kakite/core/talk/people'
import type { Line, Talk, TalkNow } from '@kakite/core/talk/talk'
import { Hand, Volume2 } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { useNotTaken } from '../frame/talk-words.tsx'
import { Menu } from '../parts/menu.tsx'
import { big } from '../use/phrases.ts'
import type { Laid as Its } from '@kakite/core/talk/what-stands'
import { reduced } from '../use/reduced.ts'

export const nameIn = (now: TalkNow, line: Line) => {
  if (line.by === 'you') return 'You'
  const its = now.people.length > 1 || line.name ? saidBy(now, line) : undefined
  return its?.person ? nameOf(its.person) : (its?.name ?? 'They')
}

export function Laid({ talk, now, laid }: { talk: Talk; now: TalkNow; laid: readonly Its[] }) {
  const box = useRef<HTMLDivElement>(null),
    { isForgetting, lines } = now
  useNotTaken(box, isForgetting || lines.some(talk.isUnkept))
  useMakesRoom(box, laid[0]?.line.id)
  return (
    <div className="talk-laid" ref={box} data-unkept={isForgetting ? '' : undefined}>
      {isForgetting && <p className="talk-none">Nothing from this talk is written down.</p>}
      {laid.length > 0 && (
        <ol aria-label="What was said">
          {laid.map(({ line, words }) => (
            <li key={line.id} data-unkept={talk.isUnkept(line) ? '' : undefined}>
              <b>{nameIn(now, line)}</b>
              <Paper talk={talk} line={line} words={words} people={now.people} />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** Press a sentence, and there's what can be done with it. */
function Paper({ talk, line, words, people }: { talk: Talk; line: Line; words: string; people: TalkNow['people'] }) {
  const isTheirs = line.by === 'them',
    small = isTheirs ? (line.english ? line.words : undefined) : line.theirs,
    says = isTheirs ? (line.english ?? words) : words
  return (
    <Menu
      button={
        <button type="button" className="talk-line" dir="auto">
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
              // It took them for somebody else. From then on everything that sounds like them is theirs.
              ...(people.length > 1 && talk.canFix(line.id)
                ? people
                    .filter(({ id }) => id !== line.voice)
                    .map((one) => ({ says: `It was ${nameOf(one)}`, does: () => talk.was([line.id], one.id) }))
                : []),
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
    if (!first || !newest || was === newest || reduced()) return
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
