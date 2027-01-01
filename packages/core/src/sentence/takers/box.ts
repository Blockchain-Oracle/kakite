// "Send", with no card in front of them and words in the box they're in. Then it's about those.
import { saidToCard } from '../../cards/card.ts'
import type { Taker } from '../here.ts'

/** Right after Kakite wrote there, "send him now" is one too. Words of their own can lie in a box for days, so then it has to be plain. */
export const box: Taker = ({ words }, { box: its }) =>
  its && saidToCard(words, its.isOurs) === 'send' ? { is: 'box', does: 'send' } : undefined
