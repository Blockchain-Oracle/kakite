// The question at the start of a meeting, and for a video or a voice message. One yes is for both: what they say is signed, and what you sign is said there (rule 46).
// "Always" says yes from then on. "Not now" is only about this one, and "Never in Zoom" stands beside it for five seconds.
import { asFault } from '@kakite/core/faults'
import { LIMIT } from '@kakite/core/now/offers'
import { asksAbout, type AsksToSign } from '@kakite/core/now/wants'
import type { Beside } from '@kakite/core/device/device'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useEffectEvent } from 'react'
import { device } from '../engine/device.ts'
import { useWays } from '../use/me.ts'
import { useNote } from '../use/note.ts'
import { useCard, useFacts, useTurns } from '../use/now.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { AppIcon } from './app-icon.tsx'
import { UNDO_MS, undoes } from './line.tsx'
import { Question } from './question.tsx'

/** For what plays. A meeting has its own part in the engine. */
type Plays = {
  signs: (asks: AsksToSign) => void
  /** They aren't asked in that app any more. */ never: (asks: AsksToSign) => void
}

/** Whose turn it is to be asked about. It's one of the sounds themselves, so the question goes when the sound does. */
export function useMayISign({ signs, never }: Plays) {
  const engine = useEngine(),
    { card } = useTurns(),
    { sounds } = useFacts(),
    said = useStore(engine.mayISign.said),
    isAlways = useWays().sounds === 'always',
    stands = useCard(said && { id: `${said.of.id}:${said.is}`, why: 'pressed' }),
    asks = !card || sounds === 'unknown' ? undefined : asksAbout(sounds, card.id)
  const yes = (of: AsksToSign) => {
    // Their camera was on already, so it stays on, and goes on from here as their voice.
    const isSigned = Boolean(engine.first.turns.now().camera)
    engine.mayISign.answers(of)
    if (of.isCall) engine.inApp.begins({ isSigned })
    else signs(of)
  }
  /** They've said yes to all of them, so nobody is asked. It still waits for its turn, like the question would. */
  const says = useEffectEvent((id: string) => asks?.id === id && yes(asks)),
    isItself = isAlways ? asks?.id : undefined
  useEffect(() => {
    if (isItself) says(isItself)
  }, [isItself])
  const shown = stands === 'has' ? said : asks && !isAlways ? { of: asks, is: undefined } : undefined
  return {
    isThere: Boolean(shown),
    shown,
    yes,
    never: (of: AsksToSign) => (of.isCall ? void engine.inApp.never() : never(of)),
  }
}

const WHERE: Record<Beside, (name: string) => string> = {
  here: (name) => `You’re in a meeting in ${name}`,
  moves: (name) => `You’re in a meeting. I’ll move ${name} over`,
  corner: (name) => `I can’t move ${name}, so they’ll stand in the corner`,
}
export function MayISign({ shown, yes, never }: ReturnType<typeof useMayISign>) {
  const engine = useEngine(),
    note = useNote(),
    { calls } = device(),
    of = shown?.of,
    { data: beside = 'here' } = useQuery({
      queryKey: ['beside', of?.id],
      queryFn: () => calls!.beside(),
      enabled: Boolean(calls && of?.isCall),
      gcTime: 0,
    })
  if (!shown || !of) return null
  const { app, name, logo } = of,
    { answers, forget } = engine.mayISign,
    its = { icon: <AppIcon id={app} name={name} logo={logo} />, isOwnIcon: !logo }
  if (shown.is === 'never')
    return (
      <Question
        key="never"
        {...its}
        goesIn={LIMIT.declineMs}
        gone={() => {
          forget()
          never(of)
        }}
        why="You can change it in You"
        says={`I won’t ask in ${name} any more.`}
        answers={[undoes(forget)]}
      />
    )
  if (shown.is === 'always')
    return (
      <Question
        key="always"
        {...its}
        goesIn={UNDO_MS}
        gone={forget}
        why="On all your computers. You can change it in You"
        says="I sign every sound from now on."
        answers={[
          undoes(() => {
            forget()
            void engine.me.setWays({ sounds: 'ask' }).catch(wrong)
          }),
        ]}
      />
    )
  if (shown.is)
    return (
      <Question
        key="not now"
        {...its}
        goesIn={LIMIT.declineMs}
        gone={forget}
        says="OK."
        answers={[{ says: `Never in ${name}`, does: () => answers(of, 'never') }]}
      />
    )
  return (
    <Question
      key={of.id}
      {...its}
      why={of.isCall ? WHERE[beside](name) : `${name} is playing something`}
      says={of.isCall ? 'Shall I sign it, and talk for you?' : 'Shall I sign it?'}
      isWide={of.isCall}
      gone={() => answers(of)}
      answers={[
        { says: 'Yes', does: () => yes(of), isMain: true },
        {
          says: 'Always',
          does: () => {
            yes(of)
            answers(of, 'always')
            void engine.me.setWays({ sounds: 'always' }).catch(wrong)
          },
        },
        { says: 'Not now', does: () => answers(of, 'not now') },
      ]}
    />
  )
  function wrong(why: unknown) {
    note({ words: asFault(why).says })
  }
}
