// One turn with the interpreter that can use their apps. Our server does the thinking and looks in the apps they connected.
// What's on this device stays here: when it's needed, the turn waits and the device hands over the few lines that fit.
import * as z from 'zod/mini'
import { MOST_LINES_BACK, MOST_WORDS_BACK } from '../constants/memory'
import { sentLine } from '../memory/contract'
import { appShown, mindRequest, pausedTurn, thought } from '../mind/contract'

const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/))
const days = z.object({ from: day, to: day })
export const DEVICE_APPS = ['calendar', 'mail'] as const
const missing = z.array(z.object({ app: z.enum(DEVICE_APPS), why: z.enum(['off', 'failed']) })).check(z.maxLength(DEVICE_APPS.length))

/** What this device could look in. "off" is one they never switched on. */
const reach = z.optional(z.enum(['on', 'off']))
export const deviceHas = z.object({ memory: z.boolean(), calendar: reach, mail: reach })
export type DeviceHas = z.infer<typeof deviceHas>

export const deviceGot = z.object({
  lines: z.array(sentLine).check(z.maxLength(2 * MOST_LINES_BACK)),
  /** Every event of these days is in the lines. */
  calendar: z.optional(days),
  mail: z.optional(z.literal(true)),
  missing: z.optional(missing),
})
export type DeviceGot = z.infer<typeof deviceGot>

export const agentStart = z.object({ ...mindRequest.shape, /** Such as Africa/Lagos. A clock alone moves an event to the wrong hour. */ zone: z.string().check(z.maxLength(60)), has: deviceHas })
export type AgentStart = z.infer<typeof agentStart>
export const agentGoesOn = z.object({ ...pausedTurn.shape, got: z.optional(deviceGot), picked: z.optional(z.string().check(z.maxLength(300))) })
export type AgentGoesOn = z.infer<typeof agentGoesOn>
export const agentRequest = z.union([agentGoesOn, agentStart])

/** What it's doing right now, for the line on the screen. */
export const DOINGS = ['finding', 'looking', 'remembering'] as const
export type Doing = { doing: (typeof DOINGS)[number]; app?: z.infer<typeof appShown> }

export const agentPart = z.discriminatedUnion('part', [
  z.object({ part: z.literal('doing'), doing: z.enum(DOINGS), app: z.optional(appShown) }),
  /** The turn waits for this. */
  z.object({ part: z.literal('need'), ...pausedTurn.shape, words: z.array(z.string()).check(z.maxLength(MOST_WORDS_BACK)), days: z.optional(days), mail: z.optional(z.boolean()) }),
  z.object({ part: z.literal('thought'), thought }),
  /** It waited too long, or our server started again. Nothing had been done. */
  z.object({ part: z.literal('gone') }),
])
export type AgentPart = z.infer<typeof agentPart>
