// Our own server's two questions about what's in front of someone, as the two apps ask them.
import { localTime } from '../doing/api'
import { type Front, type Look, look } from '../front/contract'
import { asSent } from '../memory/api'
import type { Line } from '../memory/contract'
import { asksMemory, bringToMind, dayOf, isQuestion, lookBack } from '../memory/find'
import { memoryNow } from '../memory/store'
import { asJson, ask, type Call } from '../signing/ask'
import { askInParts } from '../signing/ask-parts'
import { type Looked, lookInApps } from '../waiting/apps'
import { type MindRequest, type Thought, thought } from './contract'
import { asLines } from './earlier'

/** What does this say, and what do they want from me? */
export const lookAt = ({ front, ...call }: Call & { front: Front }): Promise<Look> => ask(look, '/api/mind/look', { ...call, ...asJson({ front, now: localTime() }) })

const askMind = ({ base, signal, ...wanted }: Call & Omit<MindRequest, 'now'>): AsyncGenerator<Thought> => askInParts(thought, '/api/mind', { base, signal, ...asJson({ ...wanted, now: localTime() }) })

type Asked = Call & Omit<MindRequest, 'now' | 'remembered'> & { /** They may have switched it off. */ remembers: boolean }
/** An answer, with the lines it was given to answer from. */
export type Thinking = { thought: Exclude<Thought, { kind: 'recall' }>; known: readonly Line[]; /** Apps of theirs it's about, that couldn't be looked in. */ missing?: Looked['missing'] }

/**
 * What did I mean? The answer may get better while it comes, and the last one counts.
 * The memory is here and the mind isn't, so what fits goes along, and it may ask to have one more look.
 */
export async function* think({ remembers, ...wanted }: Asked): AsyncGenerator<Thinking> {
  const { signed, front, must, earlier } = wanted
  const before = earlier?.at(-1)
  // Words for somebody are never a question to their calendar.
  const looked = must === 'write' ? undefined : await lookInApps(signed, dayOf(Date.now()), before?.asked)
  const missing = looked?.missing
  const memory = remembers ? await memoryNow().catch(() => undefined) : undefined
  const isAsked = must === 'do' || must === 'know' || looked !== undefined || (must === undefined && (asksMemory(signed) || (before !== undefined && isQuestion(signed) && asksMemory(before.asked))))
  // "And on Monday?" is still about the dentist.
  const about = isAsked && before ? `${before.asked} ${signed}` : signed
  let known: readonly Line[] = [...(looked?.lines ?? []), ...(memory ? bringToMind(memory, { signed: about, front, now: Date.now(), isAsked }) : [])]
  for (const isLast of [false, true]) {
    let words: readonly string[] | undefined
    const goesAlong = (memory || looked) && (isAsked || known.length > 0) ? { lines: known.map(asSent), isLast: isLast || !memory || undefined, calendar: looked?.calendar, mail: looked?.mail } : undefined
    for await (const next of askMind({ ...wanted, remembered: goesAlong })) {
      if (next.kind === 'recall') words = next.words
      // What's in their own calendar or mail isn't on the web.
      else if (next.kind === 'find' && missing?.length) yield { thought: { kind: 'unknown', question: next.question }, known, missing }
      else yield { thought: next, known: [...known, ...asLines(earlier)], missing }
    }
    if (!words || !memory) return
    if (isLast) return void (yield { thought: { kind: 'unknown', question: signed }, known, missing })
    known = [...known, ...lookBack(memory, words, Date.now(), known)]
  }
}
