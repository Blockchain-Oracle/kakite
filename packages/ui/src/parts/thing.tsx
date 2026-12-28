import { StickyNote } from 'lucide-react'
import { FAULTS } from '@kakite/core/faults'
import type { Mine } from '../data/things.ts'
import { Go } from '../frame/where.tsx'
import { timeOf } from './when.ts'

/** The second line always says what happened to it. */
export const whatHappened = ({ waiting, stuck }: Mine) => {
  if (stuck) return `Only on this device. ${FAULTS[stuck].says}`
  return waiting ? 'Only on this device so far' : 'A note to yourself'
}

/** `still` shows it without opening it. */
export function ThingLine({ thing, still = false }: { thing: Mine; still?: boolean }) {
  const inside = (
    <>
      <span className="mark"><StickyNote size={21} aria-hidden /></span>
      <span><b>{thing.words}</b><small>{whatHappened(thing)}</small></span>
      <time dateTime={thing.madeAt}>{timeOf(thing.madeAt)}</time>
    </>
  )
  return still ? <div className="item">{inside}</div> : <Go className="item" to={['library', thing.id]}>{inside}</Go>
}
