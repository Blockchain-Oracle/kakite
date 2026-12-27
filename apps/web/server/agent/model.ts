// The one place that asks OpenAI on behalf of the agent. One call at a time, never tried twice, and nothing is stored there.
import 'server-only'
import { zodResponsesFunction, zodTextFormat } from 'openai/helpers/zod'
import type { ResponseInputItem } from 'openai/resources/responses/responses'
import * as z from 'zod'
import { AGENT_MAX_TOKENS } from '@app/core/constants/agent'
import { MOST_WORDS_BACK } from '@app/core/constants/memory'
import { MIND_EFFORT, MOST_THINGS } from '@app/core/constants/mind'
import { WRITING_MODEL } from '@app/core/constants/writing'
import { SigningError } from '@app/core/signing/contract'
import { answers, filled } from '../mind-checks'
import { asOurs, openai } from '../openai'
import { thingShape } from '../things'
import type { Hands, Item } from './loop'

const act = z.object({ kind: z.literal('act'), action: z.string(), values: z.string() })
const ofAgent = [
  ...answers,
  z.object({ kind: z.literal('do'), things: z.array(z.union([act, thingShape])).max(MOST_THINGS), saidAnotherWay: z.array(z.object({ signed: z.string(), written: z.string() })) }),
  z.object({ kind: z.literal('connect'), app: z.string() }),
] as const
const shape = z.object({ thought: z.union(ofAgent) })
const shapeForForm = z.object({ thought: z.union([filled, ...ofAgent]) })
export type AgentAnswer = z.infer<typeof shapeForForm>['thought']

export const findActions = z.object({ wanted: z.array(z.string()), app: z.string().nullable() })
export const look = z.object({ action: z.string(), values: z.string() })
export const fromThisDevice = z.object({ notebook: z.array(z.string()), calendar: z.object({ from: z.string(), to: z.string() }).nullable(), mail: z.boolean() })

const TOOLS = {
  apps: [
    zodResponsesFunction({ name: 'find_actions', parameters: findActions, description: 'What can be done in the apps they connected. "wanted": one to three things to do or look up, each in a few words, such as "find an event by its time" and "change the time of an event". "app": the name of the app if it can only be that one, otherwise null.' }),
    zodResponsesFunction({ name: 'look', parameters: look, description: 'Uses one action that only looks, and gives back what it found. "action": its name, exactly as find_actions gave it. "values": what it takes, as JSON text. Ask for few and recent things, and only for the days it is about.' }),
  ],
  device: [
    zodResponsesFunction({ name: 'from_this_device', parameters: fromThisDevice, description: `Looks on their own computer. "notebook": up to ${MOST_WORDS_BACK} single words to look for further back: names, things, and other words for the same thing; empty if the notebook is not needed. "calendar": the first and the last day to look at, or null. "mail": true for the messages of the last days that they have not answered.` }),
  ],
}

type Ways = { hasForm: boolean; hasApps: boolean; hasDevice: boolean }
export const askModel =
  ({ hasForm, hasApps, hasDevice }: Ways): Hands<AgentAnswer>['model'] =>
  async (items, { leftMs, isLast, signal }) => {
    const tools = [...(hasApps ? TOOLS.apps : []), ...(hasDevice ? TOOLS.device : [])]
    const response = await openai()
      .responses.create(
        {
          model: WRITING_MODEL,
          store: false,
          // Without this its own thinking would be lost between two rounds.
          include: ['reasoning.encrypted_content'],
          max_output_tokens: AGENT_MAX_TOKENS,
          reasoning: { effort: MIND_EFFORT },
          input: items as ResponseInputItem[],
          ...(tools.length > 0 ? { tools, parallel_tool_calls: false, tool_choice: isLast ? ('none' as const) : ('auto' as const) } : {}),
          text: { format: zodTextFormat(hasForm ? shapeForForm : shape, 'thought') },
        },
        { timeout: leftMs, maxRetries: 0, signal },
      )
      .catch((cause: unknown) => {
        throw asOurs('the agent')(cause)
      })
    if (response.status !== 'completed') throw new SigningError('unknown')
    const call = response.output.find((item) => item.type === 'function_call')
    if (call) return { items: response.output as Item[], call: { id: call.call_id, name: call.name, given: asJson(call.arguments) } }
    return { items: response.output as Item[], answer: (hasForm ? shapeForForm : shape).safeParse(asJson(response.output_text)).data?.thought }
  }

export const asJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
export const asResult = (call: string, output: string) => ({ type: 'function_call_output', call_id: call, output })
export const asNote = (content: string) => ({ role: 'developer', content })
export const asPicked = (picked: string) => ({ role: 'user', content: `They picked: ${picked}` })
