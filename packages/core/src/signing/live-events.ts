// Messages Sign-Speak sends during a live call. Anything we don't use is ignored.
import * as z from 'zod/mini'
import { words } from './contract'

const session = z.object({ session: z.object({ id: z.string(), status: z.string() }) })

const message = z.discriminatedUnion('type', [
  z.extend(session, { type: z.literal('session.created') }),
  z.extend(session, { type: z.literal('session.admitted') }),
  z.object({ type: z.literal('session.waiting'), queue_position: z.nullable(z.number()) }),
  z.object({ type: z.literal('session.ended'), reason: z.string() }),
  z.object({ type: z.literal('slr.started') }),
  z.object({ type: z.literal('slr.stopped') }),
  z.object({ type: z.literal('slr.transcript.delta'), item_id: z.string(), text: z.string() }),
  z.extend(words, { type: z.literal('slr.transcript.done'), item_id: z.string() }),
  /** What somebody is saying, all of it so far, and then the finished sentence. */
  z.object({ type: z.literal('asr.transcript.delta'), item_id: z.string(), text: z.string() }),
  z.object({ type: z.literal('asr.transcript.done'), item_id: z.string(), text: z.string() }),
  z.object({ type: z.literal('slg.render.started'), item_id: z.string(), text: z.optional(z.string()) }),
  z.object({ type: z.literal('slg.render.done'), item_id: z.string() }),
  z.object({ type: z.literal('usage.update'), usage: z.object({ input_seconds: z.number() }) }),
  z.object({
    type: z.literal('error'),
    error: z.object({ code: z.string() }),
    fatal: z.boolean(),
  }),
])
export type LiveMessage = z.infer<typeof message>

export function readLiveMessage(raw: string): LiveMessage | undefined {
  try {
    const parsed = message.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : undefined
  } catch {
    return undefined
  }
}
