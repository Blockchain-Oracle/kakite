import { StickyNote } from 'lucide-react'
import { FAULTS } from '@kakite/core/faults'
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

/** `still` shows it without opening it. */
export function ThingLine({ thing, still = false }: { thing: Mine; still?: boolean }) {
  const wrong = whatIsWrong(thing)
  const inside = (
    <>
      <span className="mark"><StickyNote size={21} aria-hidden /></span>
      <span><b>{inOneLine(thing.words)}</b>{wrong && <small>{wrong}</small>}</span>
      <time dateTime={thing.madeAt}>{timeOf(thing.madeAt)}</time>
    </>
  )
  return still ? <div className="item">{inside}</div> : <Go className="item" to={['library', thing.id]}>{inside}</Go>
}
