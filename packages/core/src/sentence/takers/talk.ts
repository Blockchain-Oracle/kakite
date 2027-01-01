// To the people: all of it, whatever it sounds like (rule 78). When nobody can hear it, it stands there, and it still isn't an order.
import type { Taker } from '../here.ts'

export const talk: Taker = ({ words, to }, { isHeard }) =>
  to === 'people' ? { is: isHeard ? 'said' : 'stands', words } : undefined
