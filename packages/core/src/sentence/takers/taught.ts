// Something they taught it or saved, by its name and nothing more.
import { bareName } from '../../kept/thing.ts'
import type { Taker } from '../here.ts'

export const taught: Taker = ({ words }, { taught: all }) => {
  const its = all.filter(({ name }) => bareName(name) === bareName(words))
  return its.length === 1 ? { is: 'taught', id: its[0]!.id } : undefined
}
