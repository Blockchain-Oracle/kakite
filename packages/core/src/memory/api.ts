// Puts something that happened into a few lines worth keeping. It runs after the words are used, so nobody waits for it.
import type { Front } from '../front/contract'
import { localTime } from '../doing/api'
import type { PlanOf } from '../doing/contract'
import { asJson, ask, type Call } from '../signing/ask'
import { type KeepRequest, LONGEST_DID, type Line, type NewLine, type SentLine, type ToKeep, toKeep } from './contract'
import { bringToMind, dayOf } from './find'
import { everything, forgetLines, keepLines, memoryNow } from './store'

export const asSent = ({ id, kind, text, who, said, at, by, day, time, done, in: app }: Line): SentLine => ({ id, kind, text, who: [...who], said, on: dayOf(at), by, day, time, isDone: done === undefined ? undefined : true, in: app })

const whatToKeep = ({ base, signal, ...wanted }: Call & Omit<KeepRequest, 'now'>): Promise<ToKeep> => ask(toKeep, '/api/mind/keep', { base, signal, ...asJson({ ...wanted, now: localTime() }) })

export type Happened = {
  /** The sentence, letter or call this is about. */
  from: string
  at: number
  said?: string
  proposed?: string
  did?: string
  front?: Front
  /** All of a call that's over. */
  talk?: KeepRequest['talk']
  /** The app it went into. */
  where?: string
  base?: string
}

const lineOf = ({ kind, text, who, said, by, day, time }: NewLine, { from, at, front, talk, where }: Happened): Line => ({ id: crypto.randomUUID(), kind, text, who, said, by, day, time, at, from, where: front?.app ?? front?.site ?? where, isCall: talk && true })

/** What's worth knowing later. What was signed is remembered by itself, so when this can't be reached nothing is lost but the order. */
export async function remember(happened: Happened) {
  const { said, proposed, front, talk, at, base } = happened
  const did = happened.did?.slice(0, LONGEST_DID)
  const signed = [said, did].filter(Boolean).join('\n')
  // For a call it's what stands between them and whoever was in it.
  const about = talk ? [talk.title, ...talk.who].filter(Boolean).join(', ') : signed
  const known = bringToMind(await memoryNow(), { signed: about, front, now: at, isAsked: true }).filter(({ from }) => from !== happened.from)
  const { lines, finished } = await whatToKeep({ said, proposed, did, front, talk, known: known.map(asSent), base })
  const now = new Map((await everything()).map((line) => [line.id, line]))
  const fresh = lines.map((line) => {
    const old = line.replaces === undefined ? undefined : now.get(line.replaces)
    // What they wrote themselves stands. The new one is kept beside it.
    const isReplaced = old && !old.isTheirs && old.kind === line.kind
    return { ...lineOf(line, happened), ...(isReplaced ? { id: old.id } : {}) }
  })
  const kept = finished.flatMap((id) => {
    const line = now.get(id)
    return line?.kind === 'promise' && line.done === undefined ? [{ ...line, done: at }] : []
  })
  // Told again after they changed it: what it came to before makes way.
  const before = [...now.values()].filter((line) => line.from === happened.from && !line.isTheirs && !fresh.some(({ id }) => id === line.id))
  await forgetLines(before.map(({ id }) => id))
  await keepLines([...fresh, ...kept])
  return fresh
}

/** They said to remember it, so it stands as they said it, and stays when the sentence goes. */
export function asTheirs({ text, who, by, day, time }: Omit<PlanOf<'remember'>, 'kind'>, at = Date.now()): Line {
  const id = crypto.randomUUID()
  return { id, kind: by ? 'promise' : day ? 'date' : 'fact', text, who, said: 'you', at, from: id, by: by ?? undefined, day: day ?? undefined, time: (day && time) ?? undefined, isTheirs: true }
}
