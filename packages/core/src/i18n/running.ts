import type { Language } from '.'
import { en } from './en/running.ts'
import { es } from './es/running.ts'
import { fr } from './fr/running.ts'
import { pt } from './pt/running.ts'
import type { Place } from '../constants/jobs'
import type { Running } from '../signing/contract'

export type Part = Exclude<Place, 'apps' | 'mine' | 'status'>
export type RunningWords = typeof en

const words: Record<Language, RunningWords> = { en, es, fr, pt }
export const runningWords = (language: Language) => words[language]

/** The one thing to say about it, the worst first. */
export const lineOf = ({ line }: RunningWords, now: Running | undefined, isOffline: boolean) => {
  if (isOffline) return line.offline
  if (!now) return undefined
  if (now.server === 'down') return line.server
  if (now.signing === 'used') return line.used
  if (now.signing === 'down') return line.signing
  return now.writing === 'down' ? line.writing : undefined
}

export const PARTS = ['sign', 'read', 'videos', 'calls', 'kept'] as const satisfies Part[]
/** How one thing is doing, and what they can still do with it. */
export function partNow({ parts }: RunningWords, part: Part, { server, signing, writing }: Running) {
  const { noServer, noSigning, noWriting } = parts[part]
  if (server === 'down' && noServer) return { how: 'down', says: noServer } as const
  if ((signing === 'down' || signing === 'used') && noSigning) return { how: signing, says: noSigning } as const
  if (writing === 'down' && noWriting) return { how: 'part', says: noWriting } as const
  if ((signing === 'unknown' && noSigning) || (writing === 'unknown' && noWriting)) return { how: 'unknown' } as const
  return { how: 'up' } as const
}
