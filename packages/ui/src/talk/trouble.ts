// What isn't right in a talk, one thing at a time, and what to press. First why nobody can hear, then what only they can decide, then the rest.
import { languageName } from '@kakite/core/languages'
import type { Talk, TalkNow } from '@kakite/core/talk/talk'
import { canSay } from '@kakite/core/talk/voice'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { big } from '../data/phrases.ts'
import { listensAgain, useLikely, useTalk } from '../data/talk.ts'
import { canSign, inTheWay, useSigner, type InTheWay } from '../frame/in-the-way.tsx'

export type Trouble = Pick<InTheWay, 'says' | 'acts'> & {
  /** Nobody can be heard, so this stands where "I'm listening" was. */ isDeaf?: boolean
  /** Whoever signs can sign this line too. */ isSigned?: boolean
}
type Can = { /** They type instead of signing. */ type: () => void; /** Which language they speak. */ pick: () => void }

export function useTrouble(talk: Talk, now: TalkNow, { type, pick }: Can): Trouble | undefined {
  const { getting: fetches, isStopped } = useTalk(),
    client = useQueryClient(),
    signs = useSigner(now.signer),
    likely = useLikely(now.language),
    [seesSwitch, setSeesSwitch] = useState(false)
  const it = hearing() ?? voice() ?? inTheWay(talk, now, signs, pick, false, likely)
  return it && { ...it, isSigned: canSign(it.says, now, signs) }

  /** Why nobody can be heard. */
  function hearing(): Trouble | undefined {
    const { deaf, phase, language } = now,
      getting = fetches ?? (now.getting === undefined ? undefined : { language, part: now.getting })
    if (phase === 'rests' || phase === 'over')
      return {
        says: isStopped ? 'I’ve stopped listening.' : 'Nobody has talked for 5 minutes, so I stopped listening.',
        acts: [['Listen again', () => listensAgain(client, talk)]],
        isDeaf: true,
      }
    if (deaf?.code === 'mic-off')
      return seesSwitch
        ? {
            says: 'Press the sign beside the address, at the top, and switch the microphone on.',
            acts: [['Try again', talk.open]],
            isDeaf: true,
          }
        : { says: deaf.says, acts: [['Show me the switch', () => setSeesSwitch(true)]], isDeaf: true }
    if (deaf?.code === 'cant-hear-that')
      return { says: `I can’t hear ${languageName(language)} here.`, acts: [['Another language', pick]], isDeaf: true }
    if (deaf?.code === 'no-internet')
      return {
        says: 'No internet, so I have no voice. Type, and show it to them.',
        acts: [['Type', type]],
        isDeaf: true,
      }
    if (deaf)
      return {
        says: deaf.says,
        ...(deaf.again && deaf.code !== 'hears-nothing' && { acts: [['Try again', talk.open]] }),
        isDeaf: true,
      }
    if (getting)
      return {
        says: `Getting ${languageName(getting.language)} ready on this device. ${Math.round(getting.part * 100)}%`,
        isDeaf: true,
      }
    return undefined
  }
  /** Why they may not have heard you. */
  function voice(): Trouble | undefined {
    const last = now.lines.at(-1)
    if (last?.by !== 'you') return undefined
    if (last.is === 'press') return { says: 'Press once, and I can speak here.', acts: [['Say it', talk.wake]] }
    if (last.isUnheard && !last.isCut)
      return {
        says: 'I couldn’t hear myself. Is the sound off?',
        acts: [['Say it again', () => talk.sayAgain(last.id)]],
      }
    if (last.is === 'read')
      return {
        says:
          last.why || canSay(now.language)
            ? 'They can’t hear this one.'
            : `I have no voice for ${languageName(now.language)}.`,
        acts: [['Show it large', () => big.set({ words: last.theirs ?? last.words })]],
      }
    return undefined
  }
}
