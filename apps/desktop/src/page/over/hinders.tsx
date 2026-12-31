// What gets in the way of a call or a video, one thing at a time, and what to press.
import { baseOf, languageName } from '@kakite/core/languages'
import type { Talk, TalkNow } from '@kakite/core/talk/talk'
import { canSay } from '@kakite/core/talk/voice'
import { LOST_NOT } from '@kakite/ui/engine/signer'
import { inTheWay, useSigner } from '@kakite/ui/frame/in-the-way'
import { howLong, whyMissed } from '@kakite/ui/frame/talk-people'
import { mac } from '../bridge.ts'
import { line } from './line.tsx'
import type { useCall } from './use-call.ts'

/** That nobody can hear them comes first: they can't notice it themselves. Without a `call` it's a video, and nobody there hears them anyway. */
export function Hinders({
  call,
  talk,
  now,
  pick,
}: {
  call?: ReturnType<typeof useCall>
  talk: Talk
  now: TalkNow
  pick: () => void
}) {
  const it = call?.now,
    signs = useSigner(now.signer),
    { deaf, getting, language, lines } = now,
    last = lines.at(-1),
    its = languageName(baseOf(language))
  if (now.missed) {
    const { missed } = now,
      why = missed.is === 'not' ? missed.why : undefined
    return line(
      <>
        {missed.is === 'here'
          ? missed.words
          : missed.is === 'reading'
            ? 'One moment'
            : whyMissed({ why, isForgetting: now.isForgetting })}
        <small>{missed.is === 'here' && missed.lostNot ? LOST_NOT : howLong(missed.since)}</small>
      </>,
      [
        ...(why
          ? ([
              ['Try again', talk.missed],
              ['Sign the last words', talk.lastWords],
            ] satisfies [string, () => void][])
          : []),
        ['Close', talk.knowsIt],
      ],
    )
  }
  if (it?.isAsked) return line('The Mac asks if I may hear the call. Press Allow.')
  if (call && it?.speaks && it.call.also && it.call.also !== it.alsoIsFine)
    return line(
      <>
        {it.call.also} hears through my microphone too, so I’m silent.
        <small>Pick another microphone in one of them.</small>
      </>,
      [['Both may hear it', call.alsoIsFine]],
    )
  if (it?.speaks && it.call.gone && last?.by === 'you' && last.is === 'press')
    return line(
      <>
        {it.call.name} doesn’t hear anybody right now, so this waits.<small>Are you muted there?</small>
      </>,
    )
  if (it?.speaks && it.picksAnother)
    return line(
      <>
        They can’t hear you yet. In {it.call.name}, pick “Kakite” as the microphone.
        {it.call.microphone && <small>It uses {it.call.microphone} now, so they hear your room.</small>}
      </>,
      last?.by === 'you' ? [['Copy it for the chat', () => void mac.ask('copy', last.words)]] : [],
    )
  if (last?.by === 'you' && last.is === 'read')
    return line(last.why || canSay(language) ? 'They can’t hear this one.' : `I have no voice for ${its}.`, [
      ['Copy it for the chat', () => void mac.ask('copy', last.words)],
    ])
  if (deaf?.code === 'may-not-hear')
    return line(deaf.says, [['Show me the switch', () => void mac.ask('openHearingSwitch')]])
  if (deaf?.code === 'cant-hear-that') return line(`I can’t hear ${its} here.`, [['Another language', pick]])
  if (deaf) return line(deaf.says, deaf.again ? [['Try again', talk.open]] : [])
  if (getting !== undefined) return line(`Getting ${its} ready on this Mac. ${Math.round(getting * 100)}%`)
  const other = inTheWay(talk, now, signs, pick, !call)
  return other ? line(other.says, other.acts) : null
}
