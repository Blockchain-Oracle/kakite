// What goes when they say "forget that", and what's shown before all of it goes.
import { nextOf, type Change } from '../kept/thing.ts'
import { isSaidIn } from './along.ts'
import { isFact, isPerson, lines } from './keeping.ts'
import { inside, isClose } from './never.ts'
import { lineOf } from './says.ts'
import { isOver } from './until.ts'
import { bareCalled, isNamed, isSameLine, isSamePerson } from './who.ts'

export type ToForget = 'everything' | { called: string } | { line: string }
/** The lines that go. With somebody, also what's known about them. */
export function linesToForget(all: readonly Change[], what: ToForget): Change[] {
  const there = lines(all).filter((one) => isPerson(one) || isFact(one))
  if (what === 'everything') return there
  if ('line' in what) {
    const its = there.filter((one) => isSameLine(lineOf(one), what.line))
    return its.length
      ? its
      : there.filter((one) => isSaidIn(lineOf(one), what.line) && isSaidIn(what.line, lineOf(one)))
  }
  return there.filter((one) =>
    isPerson(one)
      ? isSamePerson(what.called, one)
      : isFact(one) && one.body.about !== undefined && bareCalled(one.body.about) === bareCalled(what.called),
  )
}
export const asForgotten = (all: readonly Change[]) => all.map((one) => nextOf(one, { words: '', gone: true }))
/** Three of them are enough to see what would be lost. */
const SHOWN_BY_NAME = 3
/** It says what's really there: a few of their people and one line of theirs. Never one that somebody beside them shouldn't read. */
export function allOfIt(all: readonly Change[]): { people: string[]; more: number; line?: string; lines: number } {
  const there = linesToForget(all, 'everything'),
    everybody = there.filter(isPerson),
    them = everybody.filter(({ body }) => !body.quiet),
    facts = there.filter(isFact),
    line = facts.find(
      ({ words, body }) =>
        !isOver(body) &&
        !body.close &&
        !body.quiet &&
        !isClose(words) &&
        !everybody.some((one) => one.body.quiet && isNamed(one, `${words} ${body.about ?? ''}`)),
    )
  return {
    people: them.slice(0, SHOWN_BY_NAME).map(({ words }) => words),
    more: Math.max(0, them.length - SHOWN_BY_NAME),
    ...(line && { line: line.words }),
    lines: facts.length,
  }
}
export function askToForgetAll(all: readonly Change[]): string {
  const { people: them, more, line, lines: many } = allOfIt(all),
    who = [...them.map(inside), ...(more ? [`${more} more`] : [])],
    names = who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who.at(-1)}` : (who[0] ?? '')
  const rest = line
    ? `“${line}”${many > 1 ? ` and ${many - 1} more like it` : ''}`
    : many
      ? many > 1
        ? `${many} things about you`
        : 'one thing about you'
      : ''
  return `Shall I forget everything? That’s ${[names && `who ${names} ${who.length > 1 || more ? 'are' : 'is'}`, rest].filter(Boolean).join(', and ')}.`
}
