// About the card in front: send, back, throw away, somebody else, or in other words.
import { isANod, saidToCard } from '../../cards/card.ts'
import { bareName } from '../../kept/thing.ts'
import type { Taker } from '../here.ts'
import { isAChange } from './changes.ts'

const NOT_BUT = /^(?:no,? )?not (?:to )?([\p{L} ]+), (?:to )?([\p{L} ]+?)[.!]*$/iu

export const card: Taker = ({ words }, { card: its }) => {
  if (!its) return undefined
  const { id, to } = its,
    does = saidToCard(words)
  if (does) return { is: 'card', id, does }
  if (isANod(words)) return { is: 'card', id, does: 'nod' }
  const [, not = '', but = ''] = NOT_BUT.exec(words) ?? []
  if (but && to.some((name) => bareName(name) === bareName(not))) return { is: 'card', id, does: 'to', not, but }
  return isAChange(words) ? { is: 'rewrite', id, how: words } : undefined
}
