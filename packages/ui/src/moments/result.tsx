// What became of what you signed or typed. It's kept already, and this finds the moment that shows it: a letter, something you asked for, or one line.
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { nextOf, type Body, type Change } from '@kakite/core/kept/thing'
import { useEffect, useEffectEvent, useState } from 'react'
import { type Made } from '../data/making.ts'
import { isAboutPicture, Seen } from '../frame/seen.tsx'
import { type Keep } from '../frame/shape-context.ts'
import { useMe } from '../use/me.ts'
import { useEngine } from '../use/provider.tsx'
import { useSave } from '../use/things.ts'
import { JobIn } from './job.tsx'
import { KeptPhrase, Learned, NotBegun, OfCard, Saved } from './kept.tsx'
import { Letter } from './letter.tsx'
import { Line, type Act } from './line.tsx'
import { Told, useTellsLine } from './remembered.tsx'
import type { LetterProps } from './use-letter.ts'
import { YourWords } from './words.tsx'

type Props = Pick<LetterProps, 'goes' | 'done' | 'signed'> & {
  note: Change
  /** Typed, and not signed. */ typed: boolean
  making: Promise<Made>
  person: Person | undefined
  /** There was a picture, and it was about that. */ hadPicture: boolean
  enter: () => void
  keep: Keep
  /** It was about the card in front of them, and that gets these words now. */ changeCard: (
    to: string,
  ) => Promise<void>
  /** When these words were meant another way. */ more?: readonly Act[]
}

export function Result(props: Props) {
  const { note, making } = props,
    [made, setMade] = useState<Made>(),
    tellsLine = useTellsLine()
  const settled = useEffectEvent((what: Made) => {
    setMade(what)
    if (what.learned) tellsLine(what.learned)
  })
  useEffect(() => {
    void making.then(settled)
  }, [making])
  return made ? <Its {...props} made={made} /> : <YourWords words={note.words} isRead />
}

const NOT_A_LETTER = new Set(['saved', 'save', 'teach'])

function Its({ made, ...props }: Props & { made: Made }) {
  const { note, typed, signed, hadPicture, keep, done, goes, more } = props,
    save = useSave(),
    { words } = note,
    is = made.written?.is,
    isAbout = isAboutPicture(made, hadPicture),
    beside = <Beside {...props} isAbout={isAbout} />
  if (made.job)
    return (
      <JobIn id={made.job} done={done}>
        {beside}
      </JobIn>
    )
  const its = { made, signed: words, done }
  const moment = made.told ? (
    <Told told={made.told} words={words} gone={made.gone} done={done} />
  ) : made.note.kind === 'phrase' ? (
    <KeptPhrase {...its} />
  ) : made.notBegun ? (
    <NotBegun
      why={made.why!}
      signed={words}
      again={() => {
        void save(nextOf(note, { gone: true, words: '' })).catch(() => {})
        void keep(words, { typed, as: made.notBegun })
      }}
    />
  ) : made.ofCard ? (
    <OfCard {...its} changeCard={props.changeCard} />
  ) : isAbout ? (
    <Seen made={made} asked={words} keep={keep} done={done} />
  ) : is === 'saved' ? (
    <Saved {...its} />
  ) : is && NOT_A_LETTER.has(is) ? (
    <Learned {...its} />
  ) : undefined
  if (moment)
    return (
      <>
        {moment}
        {beside}
      </>
    )
  // After “shorter” it's what the last one began as.
  const first = made.note.id === note.id ? words : ((made.note.body as Body<'note'>).signed ?? made.note.words)
  return (
    <Letter made={made} first={first} signed={signed} goes={goes} done={done} {...(more && { more })}>
      {beside}
    </Letter>
  )
}

/** One thing at the most, under everything else: which hand they sign with, or that they can sign in. */
function Beside({ person, signed, enter, isAbout }: Pick<Props, 'person' | 'signed' | 'enter'> & { isAbout: boolean }) {
  const engine = useEngine(),
    // Two turns with the left hand, and they never said so. It's asked once on each device: a phone may only be in the way of the other one.
    [asksHand, setAsksHand] = useState(() => Boolean(signed) && engine.camera.asksHand())
  // Signed in meanwhile, and there's nothing to say about it any more.
  const { data: me } = useMe(),
    isGuest = Boolean(person?.guest && me?.person?.guest),
    left = isGuest ? FREE_BEFORE_SIGN_IN - person!.worked : 0
  useEffect(() => {
    if (asksHand) engine.camera.change({ asked: true })
  }, [asksHand, engine])
  const signsWith = (hand: 'left' | 'right') => () => {
    engine.camera.change({ hand })
    setAsksHand(false)
  }
  if (asksHand)
    return (
      <Line
        isBeside
        says="Do you sign with your left hand?"
        acts={[
          { says: 'Yes', does: signsWith('left') },
          { says: 'No', does: signsWith('right') },
        ]}
      />
    )
  if (!isGuest || !(isAbout ? left <= 1 : left > 0)) return null
  const why = isAbout ? 'to go on' : left === 1 ? 'to keep them' : 'to keep it on every device'
  return (
    <Line
      isBeside
      says={left === 1 ? `One more, and then sign in ${why}.` : `Sign in ${why}.`}
      acts={[{ says: 'Sign in', does: enter }]}
    />
  )
}
