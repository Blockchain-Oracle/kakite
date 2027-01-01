// What one of Kakite's own tools is. Each has a file in `tools/`, where its name, the words the brain reads, what it takes and what it does stand together.
import type { Call } from '../kept/jobs.ts'
import type { Tool } from '../openai.ts'
import type { Working } from './working.ts'

/** What most inputs look like. */
export const strings = { type: 'array', items: { type: 'string' } },
  text = { type: 'string' }
/** What's done on the computer in front of them has a name that starts with this. */
export const HERE = 'here_'

export type Args = Record<string, unknown>
type Words = {
  name: string
  /** What the brain reads about it, word for word. Kept answers and OpenAI's cache are found by it. */ description: string
  /** Its inputs, each as a JSON schema. All of them are always there. */ takes: Record<string, unknown>
}
/** It just looks, and nobody has to be asked. All of these are done at once, and what comes back is told to the brain. */
type Looks = Words & {
  looks: true
  /** From now on something in here is theirs alone, or was written by others. */ isPrivate: boolean
  /** What of its answer came from somewhere else: an address in there was given by somebody, and may be used. */
  gives: (output: string) => string[]
  ends?: undefined
  run: (job: Working, call: Call, args: Args) => unknown
}
/** It does or asks something. One goes after the other, and it says if the job can go on. It can't while somebody has to answer first. */
type Does = Words & {
  looks: false
  /** It ends with something they have to answer, or with the answer itself. */ ends?: 'asks' | 'answers'
  run: (job: Working, call: Call, args: Args) => Promise<boolean>
}
/** `schema`: the way OpenAI wants to be told about it. */
export type OwnTool = (Looks | Does) & { schema: Tool }

export const tool = (its: Looks | Does): OwnTool => ({
  ...its,
  schema: {
    type: 'function',
    name: its.name,
    description: its.description,
    strict: true,
    parameters: {
      type: 'object',
      properties: its.takes,
      required: Object.keys(its.takes),
      additionalProperties: false,
    },
  },
})
