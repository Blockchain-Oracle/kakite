// Somebody needs help now. Before anything else, and without anybody thinking about it.
import { inDanger } from '../../help/danger.ts'
import type { Taker } from '../here.ts'

export const danger: Taker = ({ words }, { question }) => {
  const its = inDanger(words, Boolean(question))
  return its && { is: 'danger', danger: its }
}
