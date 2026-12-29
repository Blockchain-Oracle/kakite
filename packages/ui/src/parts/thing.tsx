import { AtSign, Feather, Signature, StickyNote } from 'lucide-react'
import { FAULTS } from '@kakite/core/faults'
import type { Body, Kind } from '@kakite/core/things'
import type { Mine } from '../data/things.ts'
import { Go } from '../frame/where.tsx'
import { timeOf } from './when.ts'

/** Only when it isn't where it should be. */
export const whatIsWrong = ({ waiting, stuck }: Mine) => {
  if (stuck) return `Only on this device. ${FAULTS[stuck].says}`
  return waiting ? 'Only on this device so far' : undefined
}

/** What it's about, in a line: a letter's first words after "Dear Maya,", and a list without its dashes. */
export function inOneLine(words: string) {
  const lines = words.split('\n').map((line) => line.trim()).filter(Boolean)
  if (lines.length > 1 && lines[0]!.endsWith(',')) lines.shift()
  const [first = ''] = lines, listed = lines.filter((line) => line.startsWith('- '))
  return first.startsWith('- ') ? listed.map((line) => line.slice(2)).join(', ') : first
}

export function ThingLine({ thing }: { thing: Mine }) {
  const wrong = whatIsWrong(thing)
  return (
    <Go className="item" to={['library', thing.id]}>
      <span className="mark"><StickyNote size={21} aria-hidden /></span>
      <span><b>{inOneLine(thing.words)}</b>{wrong && <small>{wrong}</small>}</span>
      <time dateTime={thing.madeAt}>{timeOf(thing.madeAt)}</time>
    </Go>
  )
}

const MARKS: Record<Kind, typeof StickyNote> = { note: StickyNote, text: Signature, word: AtSign, voice: Feather }
/** Anything of theirs, only to look at: a note, a text or a way of writing by its name, or a name they gave me. */
export function AnyLine({ thing: { kind, words, body, madeAt } }: { thing: Mine }) {
  const Mark = MARKS[kind], { name } = body as Partial<Body<'text'>>
  return (
    <div className="item">
      <span className="mark"><Mark size={21} aria-hidden /></span>
      <span><b>{name ?? inOneLine(words)}</b>{name !== undefined && <small className="one-line">{words.split(/\s*\n\s*/).join(', ')}</small>}</span>
      <time dateTime={madeAt}>{timeOf(madeAt)}</time>
    </div>
  )
}
