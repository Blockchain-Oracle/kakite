// What's being said in a call, in the same shape as a message on the screen. So an answer signed in a call knows the
// question it's for, and what they have on that day comes up while somebody is still asking about it.
import type { Front } from '../front/contract.ts'
import type { CallAbout } from './about.ts'
import { type Said, talkOf } from './said.ts'

/** The newest that was said, as far back as that many letters. */
export function talkInFront(said: readonly Said[], letters: number, about: CallAbout = {}): Front | undefined {
  const lines: string[] = []
  let many = 0
  for (const { by, text } of talkOf(said).toReversed()) {
    const line = `${by === 'you' ? 'YOU' : 'THEM'}: ${text}`
    many += line.length
    // One long sentence is cut at its beginning: the newest words count.
    lines.unshift(lines.length === 0 ? line.slice(-letters) : line)
    if (many > letters) break
  }
  if (lines.length === 0) return undefined
  const title = [about.title, ...(about.who ?? [])].filter(Boolean).join(', ').slice(0, 300)
  return { text: lines.join('\n'), app: about.where, title: title || undefined, isTalk: true }
}
