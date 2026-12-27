// Everything they taught it, as one file for another computer. Opening one adds to what's there and never takes away.
import * as z from 'zod/mini'
import { type Mine, mineFrom, MOST } from './contract.ts'
import { isSameSign } from './shortcuts.ts'
import { withWord } from './words.ts'

/** The choices that go along. Nothing about this computer: no camera, no keys, no places on the screen. */
export const CHOICES = ['level', 'level-email', 'level-chat', 'call-voice'] as const
export type Choices = Partial<Record<(typeof CHOICES)[number], string>>

const file = z.object({ kind: z.literal('signed-my-way'), version: z.literal(1), mine: z.unknown(), choices: z.optional(z.partialRecord(z.enum(CHOICES), z.string().check(z.maxLength(80)))) })
export const MOST_FILE_BYTES = 4_000_000

export const pack = (mine: Mine, choices: Choices) => JSON.stringify({ kind: 'signed-my-way', version: 1, mine, choices }, null, 2)

/** Nothing, if it isn't one of our files. */
export function unpack(text: string): { mine: Mine; choices: Choices } | undefined {
  try {
    const checked = file.safeParse(JSON.parse(text))
    return checked.success ? { mine: mineFrom(JSON.stringify(checked.data.mine)), choices: checked.data.choices ?? {} } : undefined
  } catch {
    return undefined
  }
}

export type Added = { words: number; shortcuts: number; ways: number }

export function joined(here: Mine, other: Mine): { mine: Mine; added: Added } {
  let words = [...here.words]
  for (const { text, misread } of other.words) {
    if (words.length >= MOST.words && !words.some((word) => word.text === text)) break
    words = withWord(words, text)
    for (const wrong of misread) words = withWord(words, text, wrong)
  }
  // What's here already wins over one with the same name.
  const shortcuts = other.shortcuts.filter(({ sign }) => !here.shortcuts.some((one) => isSameSign(one.sign, sign)))
  const ways = other.ways.filter(({ name }) => !here.ways.some((one) => one.name.toLowerCase() === name.toLowerCase()))
  const taken = new Set([...here.shortcuts, ...here.ways].map(({ id }) => id))
  const fresh = <Item extends { id: string }>(item: Item) => (taken.has(item.id) ? { ...item, id: crypto.randomUUID() } : item)
  const mine = {
    words,
    fixed: here.fixed,
    shortcuts: [...here.shortcuts, ...shortcuts.map(fresh)].slice(0, MOST.shortcuts),
    ways: [...here.ways, ...ways.map(fresh)].slice(0, MOST.ways),
  }
  return { mine, added: { words: mine.words.length - here.words.length, shortcuts: mine.shortcuts.length - here.shortcuts.length, ways: mine.ways.length - here.ways.length } }
}
