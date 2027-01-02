// Beside the picture there's always one thing. Which one, core/talk/what-stands.ts says. Here each of them has its look.
import { timeOf } from '@kakite/core/when'
import type { ReactNode } from 'react'
import { device } from '../engine/device.ts'
import { useEngine } from '../use/provider.tsx'
import { Answer, AsksYou, Says, WhoseIsIt, YourQuestion, YourTurn } from './ask.tsx'
import { LETTERS, YOUR_LETTERS } from './letters.ts'
import { TheyLearn } from './learn.tsx'
import { Before, Heard, OnItsWay, YourWords } from './mine.tsx'
import { Note } from './note.tsx'
import type { OnStage } from './on-stage.ts'
import { TheirWords } from './theirs.tsx'
import { TheyType } from './they-type.tsx'
import { TypesHere } from './types.tsx'

export function Words({
  on,
  isLarge,
  card,
}: {
  on: OnStage
  /** On the talk's own page. */ isLarge: boolean
  /** What Kakite answered, when that's a card. */ card?: ReactNode
}) {
  const { stands, now, trouble, talk, hands } = on,
    yours = YOUR_LETTERS[isLarge ? 'page' : 'small'],
    note = trouble && <Note on={on} it={trouble} />
  switch (stands.is) {
    case 'types':
      return <TypesHere key={stands.to} on={on} to={stands.to} isLarge={isLarge} />
    case 'asks':
      return stands.at === 'waits' ? <AsksYou on={on} /> : <YourQuestion words={stands.words} isLarge={isLarge} />
    case 'answer':
      return on.answer && <Answer on={on} it={on.answer} card={card} />
    case 'whose':
      return <WhoseIsIt on={on} words={stands.words} />
    case 'stopped':
      return <StoppedListening on={on} />
    case 'signs':
      return (
        <>
          <Before on={on} />
          <YourWords letters={yours}>
            <i>{stands.words}</i>
          </YourWords>
        </>
      )
    case 'yours':
      return (
        <>
          <Before on={on} />
          <YourWords letters={yours}>
            <Heard line={stands.line} />
          </YourWords>
          <OnItsWay key={stands.line.id} line={stands.line} hasCamera={Boolean(hands)} stop={talk.takeBack} />
        </>
      )
    case 'taken':
      return (
        <>
          <YourWords letters={yours} isGone>
            {stands.words}
          </YourWords>
          <p className="stage-low" role="status">
            {stands.isBegun ? 'Stopped. They heard the beginning.' : 'Not said. Sign it again.'}
          </p>
        </>
      )
    case 'your turn':
      return <YourTurn on={on} />
    case 'their sign':
      return (
        <>
          <Before on={on} />
          <Says more="Turn the computer a little, so it sees them.">Show the sign to the camera.</Says>
        </>
      )
    case 'they type':
      return <TheyType on={on} />
    case 'they learn':
      return (
        <>
          {isLarge && stands.words && <Before on={on} />}
          <TheyLearn on={on} words={stands.words} />
        </>
      )
    case 'names':
      return <WhoIsThere on={on} />
    case 'deaf':
      return trouble && <CannotHear on={on} />
    case 'theirs':
      return (
        <TheirWords now={now} lines={stands.lines} letters={LETTERS[isLarge ? 'page' : 'small']}>
          {note}
        </TheirWords>
      )
    case 'said':
      return (
        <>
          <YourWords letters={yours}>
            <span>{stands.line.words}</span>
          </YourWords>
          {note}
        </>
      )
    case 'went off':
      return <WentOff />
    case 'nobody yet':
      // Nothing was understood yet, and this is why. So it's all there is to say.
      return trouble?.is === 'loud' && trouble.more ? (
        <CannotHear on={on} />
      ) : (
        <>
          <NobodyYet on={on} />
          {note}
        </>
      )
  }
}

const NobodyYet = ({ on: { hands, isOnlyHeard } }: { on: OnStage }) =>
  isOnlyHeard && !hands ? (
    <Says more="Your camera is off.">I’m listening.</Says>
  ) : (
    <Says>{hands ? 'Sign, or let them talk.' : 'Type, or let them talk.'}</Says>
  )
/** What brings it back stands there, and not only that it's gone (rule 39). */
const WentOff = () => (
  <p className="stage-went-off" role="status">
    <b>I’m still listening.</b> No hands for a while, so your camera is off. <span>“Answer” turns it on.</span>
  </p>
)

/** They're saying who they are, from your left to your right. */
function WhoIsThere({ on: { seats } }: { on: OnStage }) {
  return seats.length ? (
    <Says>Who’s next?</Says>
  ) : (
    <Says more="Everybody says their name, starting on your left.">Who’s at the table?</Says>
  )
}
/** Nothing of what they say can be understood, so the reason stands where it would be. */
const CannotHear = ({ on }: { on: OnStage }) => {
  const { says, more, acts = [] } = on.trouble!
  return (
    <Says
      {...(more && { more })}
      {...(acts.length > 0 && {
        acts: acts.map(([name, does], i) => (
          <button key={name} type="button" data-main={i ? undefined : ''} onClick={does}>
            {name}
          </button>
        )),
      })}
    >
      {says}
    </Says>
  )
}
/** Locked or asleep, or you pressed it. It never goes on by itself (rule 84). */
function StoppedListening({ on: { stopped } }: { on: OnStage }) {
  const engine = useEngine(),
    at = stopped && timeOf(new Date(stopped.at).toISOString())
  return (
    <Says
      {...(stopped?.why === 'locked'
        ? { more: `Your ${COMPUTER()} locked at ${at}.` }
        : stopped?.why === 'slept'
          ? { more: `Your ${COMPUTER()} went to sleep at ${at}.` }
          : {})}
      acts={
        <button type="button" data-main="" onClick={engine.room.listensAgain}>
          Listen again
        </button>
      }
    >
      I’ve stopped listening.
    </Says>
  )
}
/** A page doesn't know what it runs on, and doesn't have to. */
const COMPUTER = () => (device().over ? 'Mac' : 'computer')
