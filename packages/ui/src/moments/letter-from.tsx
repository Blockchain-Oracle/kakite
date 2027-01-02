// “Sign me the letter from Harbor Garages.” The one there is lies there at once and is signed. Of several they pick one.
import { leavesLetter } from '@kakite/core/inbox/which-letter'
import { aboutIn, letterAbout, MOST_BESIDE, saysNoLetter, saysWhichLetter } from '@kakite/core/inbox/letters'
import { keyOf, type Thread } from '@kakite/core/inbox/thread'
import { lastOf } from '@kakite/core/inbox/who-wrote'
import { lastTime } from '@kakite/core/when'
import { useState } from 'react'
import type { LetterLooks } from '../engine/inbox.ts'
import type { Place } from '../engine/looks.ts'
import { useHint, useInFront } from '../frame/shape-context.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { useStore } from '../use/store.ts'
import { Wrong } from './inbox-wrong.tsx'
import { Line } from './line.tsx'
import { Looking } from './looking.tsx'
import { PickOne } from './pick-one.tsx'
import { TheirLetter } from './their-letter.tsx'

const NOTHING_MS = 6_000

type Its = {
  its: LetterLooks
  /** How they asked for it. */ words: string
  begun?: (job: string) => void
  look: (job: string) => void
  done: () => void
}
export function LetterFrom({ its, words, begun, look, done }: Its) {
  const { places, found } = useStore(its.now),
    [open, setOpen] = useState<string>(),
    isLooking = places.some(({ is }) => is === 'looks'),
    wrong = places.filter(({ is }) => is === 'silent' || is === 'out'),
    // Another mailbox can still have a newer one. Once it lies there, nothing takes its place any more.
    only = !isLooking && (its.newest || found.length === 1) ? found[0] : undefined,
    one = found.find((thread) => keyOf(thread) === open) ?? only
  if (one)
    return (
      <TheirLetter
        key={keyOf(one)}
        signs={its.signs ? its.id : undefined}
        thread={one}
        asked={words}
        others={found}
        pick={(at) => setOpen(keyOf(found[at]!))}
        back={its.newest || found.length < 2 ? undefined : () => setOpen(undefined)}
        wasRead={its.wasRead}
        begun={begun}
        look={look}
        done={done}
      />
    )
  if (isLooking) return <Looking words={words} places={places} done={done} />
  if (found.length)
    return <Which letters={found} asks={saysWhichLetter(words, its.by)} pick={setOpen} done={done} wrong={wrong} />
  return <None its={its} words={words} places={places} wrong={wrong} done={done} />
}

function Which({
  letters,
  asks,
  wrong,
  pick,
  done,
}: {
  letters: readonly Thread[]
  asks: string
  wrong: readonly Place[]
  pick: (key: string) => void
  done: () => void
}) {
  useHint('Say which one')
  useInFront({
    said: () => undefined,
    heard: (said) => {
      const at = letterAbout(said, letters)
      if (at !== undefined) pick(keyOf(letters[at]!))
      else if (leavesLetter(said) === 'close') done()
      else return undefined
      return ''
    },
  })
  const more = letters.length - MOST_BESIDE
  return (
    <PickOne
      asks={asks}
      why={wrong.length > 0 && `${wrong.map(({ label }) => label).join(' and ')} didn’t answer.`}
      of={letters.slice(0, MOST_BESIDE).map((thread, i) => ({
        id: keyOf(thread),
        picture: <ALetter />,
        name: aboutIn(thread),
        when: lastTime(lastOf(thread).at),
        isLikely: i === 0,
      }))}
      foot={more > 0 && <small>{`${more} older. Say what it was about.`}</small>}
      pick={pick}
      drop={done}
    />
  )
}
/** A sheet with something written on it. */
const ALetter = () => (
  <span className="a-letter">
    <i />
    <i />
    <i />
    <i />
  </span>
)

function None({
  its,
  words,
  places,
  wrong,
  done,
}: {
  its: LetterLooks
  words: string
  places: readonly Place[]
  wrong: readonly Place[]
  done: () => void
}) {
  const [first] = places,
    says = saysNoLetter(
      words,
      its.by,
      places.map(({ name }) => name),
      places.every(({ is }) => is === 'there'),
    )
  if (!first) return null
  // Where nobody could look, it can still be.
  if (wrong.length)
    return wrong.map((place, i) => (
      <Wrong key={place.at} place={place} again={its.again} isBeside={i > 0} gone={done} />
    ))
  return (
    <div className="inbox-nothing">
      <Line says={says} logo={<AppMark small app={first.app} name={first.name} />} lasts={NOTHING_MS} gone={done} />
    </div>
  )
}
