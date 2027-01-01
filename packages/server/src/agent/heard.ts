// Reading back what was said, asked and found out in a job. Who wrote something decides what it may lead to: only their own words are an order, and an address counts only when somebody gave it.
import { citedIn } from '../apps/what-came-back.ts'
import { isCall, type Call } from '../kept/jobs.ts'
import { NOT_AN_ORDER } from './what-comes-along.ts'
import { isFilled } from '../kinds.ts'
import type { Item } from '../openai.ts'
import { HERE, type OwnTool } from './tool.ts'

/** One of Kakite's own tools, by its name. */
export type ByName = (name: string) => OwnTool | undefined

export const argsOf = ({ arguments: said }: Call): Record<string, unknown> => {
  try {
    return (typeof said === 'string' ? JSON.parse(said) : said) ?? {}
  } catch {
    return {}
  }
}
/** What came back from their apps in this job, as data again. */
export const readIn = (heard: Item[]) =>
  heard.flatMap(({ type, output }) => {
    if (type !== 'function_call_output' || typeof output !== 'string') return []
    try {
      return [JSON.parse(output) as unknown]
    } catch {
      return []
    }
  })
/** What came of one step. */
export const cameOf = (heard: Item[], id: string): unknown => {
  const its = heard.find((one) => one.type === 'function_call_output' && one.call_id === id)
  return its && readIn([its])[0]
}
/** Asked for some fields only. This list only makes it more careful. */
const ONLY_SOME =
  /^(?:(?:response|return|include)_?)?(?:fields?|select|projection|mask|columns|properties|attributes)$/i
export function readHow(heard: Item[]) {
  const narrow = new Set(
    heard
      .filter(isCall)
      .filter((call) => Object.entries(argsOf(call)).some(([name, is]) => ONLY_SOME.test(name) && isFilled(is)))
      .map(({ call_id: id }) => id),
  )
  const all = heard.flatMap((item) =>
    readIn([item]).map((read) => ({ read, isNarrow: narrow.has(String(item.call_id)) })),
  )
  return {
    read: all.map(({ read }) => read),
    partly: new Set(all.filter(({ isNarrow }) => isNarrow).map(({ read }) => read)),
  }
}
/** The words of something that was said. A picture beside them has none. */
const wordsOf = ({ content }: Item) =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content.map((part: { text?: string }) => part.text ?? '').join('\n')
      : ''
/** What they said when they were asked something. */
export const answeredIn = (heard: Item[]) =>
  readIn(heard).flatMap((one) => {
    const { they_said: words } = (one ?? {}) as { they_said?: unknown }
    return typeof words === 'string' ? [words] : []
  })
/** Only what they said themselves. What was selected or on their screen came along with it, and others may have written that. */
export const saidIn = (heard: Item[]) =>
  [
    ...heard
      .filter(({ role }) => role === 'user')
      .map(wordsOf)
      .filter((words) => !words.includes(NOT_AN_ORDER)),
    ...answeredIn(heard),
  ].join('\n')
const askedIn = (heard: Item[]) => new Map(heard.filter(isCall).map(({ call_id: id, name }) => [id, name]))
/** What the apps themselves answered, and none of our own steps. */
export const appsIn = (heard: Item[], own: ByName) => {
  const asked = askedIn(heard)
  return readIn(
    heard.filter(({ call_id: id }) => !own(asked.get(String(id)) ?? '') && !asked.get(String(id))?.startsWith(HERE)),
  )
}
/**
 * Every word that came from somewhere else. What it wrote itself comes back to it as well: in its own steps, in the name of a file. That gives nobody an address.
 * And so can the answer of whoever read a file or the web for it, because it made up the question. Of the web only the pages count that really came up.
 */
export function givenIn(heard: Item[], own: ByName) {
  const asked = askedIn(heard),
    came = ({ call_id: id, output }: Item) => {
      if (typeof output !== 'string') return []
      const its = own(asked.get(String(id)) ?? '')
      return its ? (its.looks ? its.gives(output) : []) : [output]
    }
  return [
    ...heard.flatMap((item) =>
      item.type === 'function_call_output' ? came(item) : item.role === 'user' ? [wordsOf(item)] : [],
    ),
    ...answeredIn(heard),
    ...citedIn(heard),
  ]
}
const AN_OWN_LINK = /^(?:htmlLink|permalink|webViewLink|web_url|html_url|display_url|share_url)$/i
/** The app's own address for a thing of theirs, exactly as it gave it. */
export const isOwnLink = (page: string, read: unknown): boolean =>
  typeof read === 'object' &&
  read !== null &&
  Object.entries(read).some(([key, is]) => (is === page && AN_OWN_LINK.test(key)) || isOwnLink(page, is))
