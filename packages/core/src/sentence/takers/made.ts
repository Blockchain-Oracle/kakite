// About what Kakite just wrote for them.
import { bareName } from '../../kept/thing.ts'
import type { Taker } from '../here.ts'
import { isAChange } from './changes.ts'

const BEFORE = new Set(['back', 'the first one', 'my own words', 'the one before', 'put mine back'])

export const made: Taker = ({ words }, { made: its }) => {
  if (!its) return undefined
  if (BEFORE.has(bareName(words))) return { is: 'made', id: its.id, does: 'back' }
  return isAChange(words) ? { is: 'rewrite', id: its.id, how: words } : undefined
}
