import { bareName } from '@kakite/core/things'

export const asWritten = (fact: string) => fact.charAt(0).toUpperCase() + fact.slice(1)
export const withoutEnd = (words: string) => words.trim().replace(/[.!?]+$/, '')
/** Enough to know which one it is. A word is only cut when it's all there is. */
const SHORTLY = 22
export function shortly(words: string) {
  const line = withoutEnd(words).replaceAll(/\s+/g, ' ')
  if (line.length <= SHORTLY) return line
  const end = line.lastIndexOf(' ', SHORTLY)
  return `${line.slice(0, end > 0 ? end : SHORTLY).replace(/[,;:]$/, '')}…`
}
/** Two texts can have the same name. Then it's how they begin. */
export const nameOf = ({ name, words }: { name: string; words: string }, among: { name: string }[]) =>
  among.filter((one) => bareName(one.name) === bareName(name)).length > 1 ? shortly(words) : name
