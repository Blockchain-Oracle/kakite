// "The first two are done. I’m making the third." Only what its own steps say, and never a number somebody made up.
import { NUMBERS, PLACES } from './file.ts'
import { newestOf, type Job, type Step } from './job.ts'

export type Making = { /** What they're called together. */ name: string; all: number; made: number }
/** It makes several things at once, and some of them can be there already. */
export function makingOf({ says, stands, makes = 0, made = 0 }: Step): Making | undefined {
  return stands === 'doing' && makes > 1 ? { name: says.replace(/ \(\d+\)$/, ''), all: makes, made } : undefined
}
export const makingIn = (job: Pick<Job, 'steps' | 'since'>) => {
  const step = newestOf(job).findLast(({ stands }) => stands === 'doing')
  return step && makingOf(step)
}
const inWords = (n: number) => NUMBERS[n - 1] ?? String(n)
export const makesLine = ({ all }: Making) => `Making ${inWords(all)}`

export function howFar({ all, made }: Making) {
  const left = all - made
  if (!made) return `I’m making all ${inWords(all)} at once. None is done yet.`
  if (left <= 0) return `All ${inWords(all)} are done. I’m putting them together.`
  const are = made === 1 ? 'The first one is done.' : `The first ${inWords(made)} are done.`
  return `${are} I’m making the ${left === 1 ? (PLACES[made] ?? 'last one') : `other ${inWords(left)}`}.`
}
