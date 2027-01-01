// A few things to pick from, as words: "Dad", "Dad, work", "WhatsApp". Who or what each of them is, from what's known already. Nobody is asked for it.
import { bareName, type Body, type Place } from '../kept/thing.ts'

/** Somebody they know: how they call them, and where they write to them. */
export type Known = { words: string; body: Pick<Body<'person'>, 'name' | 'at'> }
export type AnApp = { app: string; name: string }
export type Shown = {
  /** Exactly the words that were offered. Pressing it is the same as signing them. */ says: string
  is: 'person' | 'app'
  /** What the app is called where its logo is. For a person: where they write to them. */ logo?: string
  /** When they last wrote there. */ last?: string
}

const newest = (at: readonly Place[] = []) => at.toSorted((a, b) => b.last.localeCompare(a.last))[0]
const isCalled = (said: string, { words, body }: Known) => {
  const its = bareName(said)
  return [words, body.name].some((name) => name !== undefined && bareName(name) === its)
}
/** The address in "Peter Weber, peter@example.com" says for sure who it is. */
const isAt = (said: string, { body }: Known) =>
  body.at?.some(({ address }) => address && said.toLowerCase().includes(address.toLowerCase())) ?? false

/** Whoever of theirs a question names: "Where do you write to Dad?" */
export const namedIn = <One extends Known>(about: string, people: readonly One[]) => {
  const asked = ` ${bareName(about)} `
  return people.find(({ words }) => asked.includes(` ${bareName(words)} `))
}

/**
 * All of them, or nothing: one plain word beside two faces would look like something else than it is.
 * `about`: the question they stand under. "Where do you write to Dad?" says whose chats the times are from.
 */
export function knownAs(
  choices: readonly string[],
  { about, people, apps }: { about: string; people: readonly Known[]; apps: readonly AnApp[] },
): Shown[] | undefined {
  const whose = namedIn(about, people)
  const all = choices.flatMap((says): Shown[] => {
    const person = people.find((one) => isAt(says, one)) ?? people.find((one) => isCalled(says, one))
    if (person) {
      const at = newest(person.body.at)
      return [{ says, is: 'person', ...(at?.key && { logo: at.key }), ...(at && { last: at.last }) }]
    }
    const app = apps.find(({ name }) => bareName(name) === bareName(says)),
      // Where they've written to them before counts too. WhatsApp can't be connected, and a Mac writes there anyway.
      at = whose?.body.at?.find((one) => (app && one.key === app.app) || bareName(one.app) === bareName(says)),
      logo = app?.app ?? at?.key
    return app || at ? [{ says, is: 'app', ...(logo && { logo }), ...(at && { last: at.last }) }] : []
  })
  return choices.length > 1 && all.length === choices.length ? all : undefined
}
