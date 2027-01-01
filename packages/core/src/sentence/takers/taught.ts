// Something they taught it, by its name and nothing more. In a text box “Good morning” is for somebody, so it's written there, and can be done instead.
import { bareName } from '../../kept/thing.ts'
import { isInBox, type Taker } from '../here.ts'

export const taught: Taker = ({ words }, here) => {
  if (isInBox(here)) return undefined
  const { taught: all } = here
  const its = all.filter(({ name }) => bareName(name) === bareName(words))
  return its.length === 1 ? { is: 'taught', id: its[0]!.id } : undefined
}
