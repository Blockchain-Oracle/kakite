// What gets in the way of a call or a video, one thing at a time, and what to press.
import { baseOf, languageName } from '@kakite/core/languages'
import type { Talk, TalkNow } from '@kakite/core/talk/talk'
import { canSay } from '@kakite/core/talk/voice'
import { LOST_NOT } from '@kakite/ui/engine/signer'
import { gettingReady, inTheWay, useSigner } from '@kakite/ui/frame/in-the-way'
import { howLong, whyMissed } from '@kakite/ui/frame/talk-people'
import { Line, type OneLine } from '@kakite/ui/moments/line'
import { mac } from '../bridge.ts'
import type { useCall } from './use-call.ts'

/** That nobody can hear them comes first: they can't notice it themselves. Without a `call` it's a video, and nobody there hears them anyway. */
export function Hinders({ call, talk, now }: { call?: ReturnType<typeof useCall>; talk: Talk; now: TalkNow }) {
  const it = call?.now,
    signs = useSigner(now.signer),
    { deaf, getting, language, lines } = now,
    last = lines.at(-1),
    its = languageName(baseOf(language))
  if (now.missed) {
    const { missed } = now,
      why = missed.is === 'not' ? missed.why : undefined
    return says(
      missed.is === 'here'
        ? missed.words
        : missed.is === 'reading'
          ? 'One moment.'
          : whyMissed({ why, isForgetting: now.isForgetting }),
      {
        small: missed.is === 'here' && missed.lostNot ? LOST_NOT : howLong(missed.since),
        acts: [
          ...(why
            ? [
                { says: 'Try again', does: talk.missed, isMain: true },
                { says: 'Sign the last words', does: talk.lastWords },
              ]
            : []),
          { says: 'Close', does: talk.knowsIt },
        ],
      },
    )
  }
  if (it?.isAsked) return says('The Mac asks if I may hear the call. Press Allow.')
  if (call && it?.speaks && it.call.also && it.call.also !== it.alsoIsFine)
    return says(`${it.call.also} hears through my microphone too, so I’m silent.`, {
      small: 'Pick another microphone in one of them.',
      acts: [{ says: 'Both may hear it', does: call.alsoIsFine }],
    })
  if (it?.speaks && it.call.gone && last?.by === 'you' && last.is === 'press')
    return says(`${it.call.name} doesn’t hear anybody right now, so this waits.`, { small: 'Are you muted there?' })
  if (it?.speaks && it.picksAnother)
    return says(`They can’t hear you yet. In ${it.call.name}, pick “Kakite” as the microphone.`, {
      small: it.call.microphone && `It uses ${it.call.microphone} now, so they hear your room.`,
      acts: last?.by === 'you' ? [copies(last.words)] : [],
    })
  if (last?.by === 'you' && last.is === 'read')
    return says(last.why || canSay(language) ? 'They can’t hear this one.' : `I have no voice for ${its}.`, {
      acts: [copies(last.words)],
    })
  if (deaf?.code === 'may-not-hear')
    return says(deaf.says, {
      acts: [{ says: 'Show me the switch', does: () => void mac.ask('openHearingSwitch'), isMain: true }],
    })
  if (deaf) return says(deaf.says, { again: deaf.again ? talk.open : undefined })
  if (getting !== undefined) return says(gettingReady(getting))
  const other = inTheWay(talk, now, signs, !call)
  return other ? says(other.says, { acts: other.acts?.map(([name, does]) => ({ says: name, does })) }) : null
}
const says = (words: string, more: Omit<OneLine, 'says'> = {}) => <Line says={words} {...more} isQuiet />
const copies = (words: string) => ({ says: 'Copy it for the chat', does: () => void mac.ask('copy', words) })
