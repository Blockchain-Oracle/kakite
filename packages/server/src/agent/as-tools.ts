// The way the brain is told about actions that aren't Kakite's own: those in their apps, those on the computer in front of them, and the web.
import { shapeOf, type Ability } from '@kakite/core/deeds/index'
import { carriesFiles, filesIn, type Action } from '../apps/composio.ts'
import type { Connected } from '../apps/connected.ts'
import type { Item, Tool } from '../openai.ts'
import { HERE, strings, text } from './tool.ts'
import type { Working } from './working.ts'

const SAYS = {
  kakite_says: {
    type: 'string',
    description: 'What this does, for them to read, in two to six plain words, without the app’s name.',
  },
}
/** So that nothing is made up in words that go to others. Our own code finds the brackets, and nothing goes while one is there. */
const OPEN = {
  kakite_open: {
    ...strings,
    description:
      'For words that somebody else will read: what has to be in there, and nobody told you, and you can’t look up, each as a short question: "how much?". Write each one into the words too, where it belongs, in square brackets: "It costs [how much?]." They fill it in before it goes. Never make it up instead.',
  },
}
/** So that the same word finds them next time. What they really said is looked for by our own code. */
const CALLED = {
  kakite_people: {
    type: 'array',
    items: { type: 'object', properties: { called: text, is: text }, required: ['called', 'is'] },
    description:
      'Only when it goes to somebody they named or described. For each of them, "called": the word they used, exactly as they said it: "Dad", "my landlord", "Kemi". "is": who that is here, exactly as you wrote it into this action.',
  },
}
/** Answering somebody is a choice. All of them lie on the card, and one press changes it from one to another. */
const ANSWERS = {
  kakite_theirs: {
    ...text,
    description:
      'Only when this answers something somebody wrote: what they said or asked there, one to three sentences, word for word as it stands in what you read. Without the greeting, the signature, or anything older.',
  },
  kakite_answer: {
    ...text,
    description: 'Only when this answers somebody: the name of this answer, in one to five words: "Yes, Friday".',
  },
  kakite_others: {
    type: 'array',
    items: { type: 'object', properties: { says: text, words: text }, required: ['says', 'words'] },
    description:
      'Only when this answers somebody, and they did not say themselves what to answer: one or two other answers that really say something different, for them to pick from. "says": its name, in one to five words. "words": all of it, as it would go out. The same rules for these: nothing made up, and what nobody told you stays open in square brackets.',
  },
}
/** What of it is ours, and never goes to the app. */
/** A step our own code asks for, written down like one of the brain's. */
export const ourCall = (
  id: string,
  { name, args }: { name: string; args: Item },
  says: string,
  { label }: Connected,
): Item => ({
  type: 'function_call',
  call_id: id,
  name,
  arguments: JSON.stringify({ kakite_says: says, kakite_account: label, ...args }),
})
export const withoutOurs = (args: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(args).filter(([name]) => !name.startsWith('kakite_')))
/** Our own abilities keep to their shape. Other people's actions are described by others, and OpenAI is strict only with some shapes. */
export const asTool = ({ name, description, takes }: Action, apps: Connected[]): Tool => {
  const { properties = {}, required = [], ...rest } = takes as { properties?: object; required?: string[] },
    twins = apps.filter(({ app, hasTwin }) => hasTwin && app === appIn(name, apps)?.app).map(({ label }) => label)
  const which =
    twins.length > 1
      ? {
          kakite_account: {
            type: 'string',
            enum: twins,
            description:
              'Which of their accounts there, when what they said or what it is for tells you. Otherwise leave it out: then it goes where they did this the last time, and they see which one it is.',
          },
        }
      : {}
  return {
    type: 'function',
    name,
    description: description.slice(0, 1_000),
    strict: false,
    parameters: {
      ...rest,
      type: 'object',
      properties: { ...SAYS, ...OPEN, ...CALLED, ...ANSWERS, ...which, ...properties },
      required: ['kakite_says', ...required],
    },
  }
}
export const appIn = (action: string, apps: Connected[]) =>
  apps
    .filter(({ app }) => action.toLowerCase().startsWith(`${app}_`))
    .toSorted((a, b) => b.app.length - a.app.length)[0]
export function ofDevice(name: Ability): Tool {
  const { tells, ...takes } = shapeOf(name)
  return {
    type: 'function',
    name: `${HERE}${name}`,
    description: tells,
    strict: false,
    parameters: {
      ...takes,
      properties: { ...SAYS, ...takes.properties },
      required: ['kakite_says', ...(takes.required ?? [])],
    },
  }
}

/** What an app calls a file is a place at the service that carries it. We only take our own ids for one, and nobody clever has to make a place up. */
const A_FILE_OF_YOURS = 'The id of a file you made for them. Nothing else fits here'
function withOurFiles(action: Action, carries: boolean): Action {
  const {
      takes,
      takes: { properties = {}, required = [] },
    } = action as { takes: { properties?: Record<string, unknown>; required?: string[] } },
    its = filesIn(action),
    names = Object.keys(its)
  if (!names.length) return action
  const rest = Object.fromEntries(Object.entries(properties).filter(([name]) => !names.includes(name)))
  if (!carries)
    return {
      ...action,
      description: `No file can go along from here yet, so leave that to them. ${action.description}`,
      takes: { ...takes, properties: rest, required: required.filter((name) => !names.includes(name)) },
    }
  return {
    ...action,
    takes: {
      ...takes,
      properties: {
        ...rest,
        ...Object.fromEntries(
          Object.entries(its).map(([name, many]) => [
            name,
            many === 'several'
              ? { type: 'array', items: { type: 'string' }, description: A_FILE_OF_YOURS }
              : { type: 'string', description: A_FILE_OF_YOURS },
          ]),
        ),
      },
    },
  }
}

/** Only asked when one of them takes a file at all. */
export async function withOurs(actions: Action[]) {
  return actions.some((one) => Object.keys(filesIn(one)).length)
    ? carriesFiles('').then(
        (carries) => actions.map((one) => withOurFiles(one, carries)),
        () => actions.map((one) => withOurFiles(one, false)),
      )
    : actions
}
export const web = (job: Working): Tool => ({
  type: 'web_search',
  search_context_size: 'low',
  user_location: { type: 'approximate', timezone: job.row.from.zone },
})
