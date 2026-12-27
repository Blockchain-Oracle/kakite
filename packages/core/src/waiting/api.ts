// Our server's one question about new messages: who needs an answer?
import { localTime } from '../doing/api'
import { asJson, ask, type Call } from '../signing/ask'
import { type Letter, sorted, type WaitingLetter } from './contract'

/** In the order they came in, the newest first. */
export async function sortLetters({ letters, ...call }: Call & { letters: readonly Letter[] }): Promise<WaitingLetter[]> {
  if (letters.length === 0) return []
  const sent = letters.map(({ at, ...letter }) => ({ ...letter, on: localTime(new Date(at)) }))
  const { letters: known } = await ask(sorted, '/api/mind/waiting', { ...call, ...asJson({ letters: sent, now: localTime() }) })
  return letters.flatMap(({ id, at }) => {
    const one = known.find((letter) => letter.id === id)
    return one ? [{ ...one, at }] : []
  })
}
