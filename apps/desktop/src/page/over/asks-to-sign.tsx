// "Shall I sign it?" for whatever makes a sound in another app: a meeting, a video, a voice message. It's asked each time, and only when it's its turn.
// Not now is only about this one. "Never in Zoom" comes after it, for five seconds.
import { LIMIT } from '@kakite/core/now/offers'
import { callId, soundId } from '@kakite/core/now/wants'
import { useCard, useFacts, useTurns } from '@kakite/ui/use/now'
import { useEngine } from '@kakite/ui/use/provider'
import { useState } from 'react'
import { undoes } from '@kakite/ui/moments/line'
import { AppIcon } from './app-icon.tsx'
import { Question } from '@kakite/ui/moments/question'

type Asks = {
  /** Of its card. */ id: string
  app: string
  /** Of the app or the page. */ name: string
  logo?: string
  isCall: boolean
  /** They've said no to this one, and what comes of that. */ said?: 'not now' | 'never'
}
/** What's asked about right now. It's one of the sounds themselves, so the question goes when the sound does. */
export function useAsksToSign() {
  const { card } = useTurns(),
    { sounds } = useFacts(),
    { first } = useEngine(),
    [declined, setDeclined] = useState<Asks>(),
    stands = useCard(declined && { id: `${declined.id}:${declined.said}`, why: 'pressed' }),
    /** That's answered, so nobody asks it again. */ says = (asks: Asks, said?: Asks['said']) => {
      first.done(asks.id)
      setDeclined(said && { ...asks, said })
    }
  return { asks: stands === 'has' ? declined : sounds === 'unknown' || !card ? undefined : askedBy(card.id), says }

  function askedBy(id: string): Asks | undefined {
    if (sounds === 'unknown') return
    for (const one of sounds) {
      if (one.call && callId(one) === id) return { id, app: one.app, ...one.call, isCall: true }
      if (one.plays !== undefined && soundId(one) === id)
        return { id, app: one.app, name: one.name ?? one.app, isCall: false }
    }
  }
}
export function AsksToSign({
  asks,
  says,
  signs,
  never,
}: ReturnType<typeof useAsksToSign> & {
  signs: (asks: Asks) => void
  /** They won't be asked in this app any more. */ never: (asks: Asks) => void
}) {
  if (!asks) return null
  const { id, app, name, logo, isCall, said } = asks,
    its = { icon: <AppIcon id={app} name={name} logo={logo} />, isOwnIcon: !logo },
    passes = { ...its, goesIn: LIMIT.declineMs },
    closes = () => says(asks)
  if (said === 'never')
    return (
      <Question
        key={said}
        {...passes}
        gone={() => {
          closes()
          never(asks)
        }}
        why="You can change it in You"
        says={`I won’t sign anything in ${name}.`}
        isWide
        answers={[undoes(closes)]}
      />
    )
  if (said)
    return (
      <Question
        key={said}
        {...passes}
        gone={closes}
        says="OK."
        answers={[{ says: `Never in ${name}`, does: () => says(asks, 'never') }]}
      />
    )
  return (
    <Question
      key={id}
      {...its}
      why={isCall ? `A call in ${name}` : `Something’s playing in ${name}`}
      says={isCall ? 'Shall I sign it to you?' : 'Shall I sign it?'}
      gone={closes}
      answers={[
        {
          says: 'Yes',
          does: () => {
            closes()
            signs(asks)
          },
          isMain: true,
        },
        { says: 'Not now', does: () => says(asks, 'not now') },
      ]}
    />
  )
}
