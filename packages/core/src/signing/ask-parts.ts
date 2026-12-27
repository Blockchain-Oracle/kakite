// The same as asking once, for an answer that comes a piece at a time: one line of JSON for each.
import type * as z from 'zod/mini'
import { send, trouble } from './ask'
import { failureBody } from './contract'

type Request = RequestInit & { base?: string }

export async function* askInParts<Schema extends z.ZodMiniType>(schema: Schema, path: string, request: Request): AsyncGenerator<z.infer<Schema>> {
  const response = await send(path, request)
  if (!response.body) throw trouble('unknown')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let waiting = ''
  for (;;) {
    const { done, value } = await reader.read()
    waiting += value ?? ''
    const lines = waiting.split('\n')
    waiting = lines.pop() ?? ''
    for (const line of lines) {
      const part: unknown = JSON.parse(line)
      const failed = failureBody.safeParse(part)
      if (failed.success) throw trouble(failed.data.failure)
      const checked = schema.safeParse(part)
      if (!checked.success) throw trouble('unknown')
      yield checked.data
    }
    if (done) return
  }
}
