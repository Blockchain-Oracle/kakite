// What was said in a call, in order. Plain work on plain lists, so it can be checked without a call.
import { MOST_FOR_NOTES, NEW_PARAGRAPH_MS, PART_BACK_WORDS, PART_ENDS_MS, PART_ON_WORDS } from '../constants/calls.ts'
import type { TalkLine } from './contract.ts'

/** One sentence of theirs, one answer of yours, or a hole where the line was gone. */
export type Said =
  | { id: string; by: 'them'; text: string; at: number; to: number; isOpen?: boolean }
  | { id: string; by: 'you'; text: string; at: number; how: 'said' | 'copied' | 'sent' }
  | { id: string; by: 'gap'; at: number; to?: number }
export type Theirs = Extract<Said, { by: 'them' }>
export type Yours = Extract<Said, { by: 'you' }>

/** Every update carries the whole sentence so far, so it takes the place of the last one. */
export function heard(all: readonly Said[], { id, text, isDone, now }: { id: string; text: string; isDone: boolean; now: number }): readonly Said[] {
  const at = all.findIndex((one) => one.id === id)
  const old = all[at]
  const words = text.trim()
  // A cough or a door can open a sentence that ends up empty. One we cut short ourselves can too, and that one stays.
  if (!words) return isDone && old?.by === 'them' && old.isOpen ? all.filter((one) => one.id !== id) : all
  const next: Theirs = { id, by: 'them', text: words, at: old?.at ?? now, to: now, ...(!isDone && { isOpen: true }) }
  return old ? all.with(at, next) : [...all, next]
}

/** The line dropped in the middle of a word: what was there of it stays. */
export const settle = (all: readonly Said[]): readonly Said[] => all.map((one) => (one.by === 'them' && one.isOpen ? { ...one, isOpen: undefined } : one))

/** Somebody is in the middle of a sentence. */
export const isTalking = (all: readonly Said[]) => all.some((one) => one.by === 'them' && one.isOpen)

/** The last word may still change while it's being said. */
export function cutLastWord({ text, isOpen }: Theirs): [sure: string, maybe: string] {
  if (!isOpen) return [text, '']
  const at = text.lastIndexOf(' ') + 1
  return [text.slice(0, at), text.slice(at)]
}

export type Block = { id: string; at: number } & ({ by: 'them'; lines: Theirs[] } | { by: 'you'; line: Yours } | { by: 'gap'; to?: number })

/** Sentences that follow each other closely belong together. We can't tell people apart, so nothing here says who. */
export function inBlocks(all: readonly Said[]): Block[] {
  const blocks: Block[] = []
  for (const one of all) {
    const last = blocks.at(-1)
    if (one.by === 'gap') blocks.push(one)
    else if (one.by === 'you') blocks.push({ id: one.id, at: one.at, by: 'you', line: one })
    else if (last?.by === 'them' && one.at - (last.lines.at(-1)?.to ?? 0) < NEW_PARAGRAPH_MS) last.lines.push(one)
    else blocks.push({ id: one.id, at: one.at, by: 'them', lines: [one] })
  }
  return blocks
}

const words = (text: string) => text.match(/\S+/g)?.length ?? 0
export const wordsOfTheirs = (all: readonly Said[]) => all.reduce((sum, one) => (one.by === 'them' ? sum + words(one.text) : sum), 0)

/** As it's sent to be summed up or remembered. Of hours of it, the last ones. */
export function talkOf(all: readonly Said[]): TalkLine[] {
  const talk: TalkLine[] = []
  let many = 0
  for (const one of all.toReversed()) {
    if (one.by === 'gap') continue
    many += one.text.length
    if (many > MOST_FOR_NOTES) break
    talk.unshift({ by: one.by, text: one.text })
  }
  return talk
}

/**
 * The part they want signed. By itself it's the last few sentences, back to where somebody last stopped for long.
 * From a sentence they pressed, it's that one, and the next ones if it's too short to say anything.
 */
export function partOf(all: readonly Said[], from?: string): { ids: string[]; text: string } | undefined {
  const isBack = from === undefined
  const start = isBack ? all.length - 1 : all.findIndex(({ id }) => id === from)
  const part: Theirs[] = []
  let many = 0
  for (let i = start; i >= 0 && i < all.length; i += isBack ? -1 : 1) {
    const one = all[i]
    if (one?.by !== 'them') {
      if (part.length > 0) break
      continue
    }
    const near = part.at(-1)
    if (near && (isBack ? near.at - one.to : one.at - near.to) > PART_ENDS_MS) break
    // Somebody is still saying it, so its end isn't sure. If that's all there is, it has to do.
    if (one.isOpen && isBack && all.slice(0, i).some(({ by }) => by === 'them')) continue
    part.push(one)
    many += words(one.text)
    if (many >= (isBack ? PART_BACK_WORDS : PART_ON_WORDS)) break
  }
  if (part.length === 0) return undefined
  if (isBack) part.reverse()
  return { ids: part.map(({ id }) => id), text: part.map(({ text }) => text).join(' ') }
}

/** For a file or the clipboard. */
export const asText = (all: readonly Said[], names: { them: string; you: string; gap: string }) =>
  inBlocks(all)
    .map((block) => (block.by === 'gap' ? `[${names.gap}]` : block.by === 'you' ? `${names.you}: ${block.line.text}` : `${names.them}: ${block.lines.map(({ text }) => text).join(' ')}`))
    .join('\n\n')
