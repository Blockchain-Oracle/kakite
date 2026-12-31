// A locked box at OpenAI where a program can run: no internet, nothing of ours in it, and thrown away afterwards. What goes in and comes out only goes through here.
import { posix } from 'node:path'
import { Fault } from '@kakite/core/faults'
import { z } from 'zod'
import { env } from './env.ts'

const AT = 'https://api.openai.com/v1/containers',
  FOLDER = '/mnt/data/'
/** It's gone by itself after this, also when nobody came to throw it away. */
const STAYS_MINUTES = 20
/** Three cents for twenty minutes, and never less than five. From the price page, 29 December 2026. */
export const A_BOX_MICROS = 7_500
const MOST_IN_A_BOX = 100

const One = z.object({ id: z.string() }),
  Listed = z.object({
    data: z.array(
      z.object({
        id: z.string(),
        path: z.string(),
        bytes: z.number().nullish(),
        source: z.string().nullish(),
        created_at: z.number().nullish(),
      }),
    ),
  })
export type InTheBox = { id: string; name: string; size: number; at: number }
const auth = () => ({ authorization: `Bearer ${env.openai}` })

async function ask(to: string, how: RequestInit, what: string): Promise<Response> {
  const got = await fetch(`${AT}${to}`, { ...how, headers: { ...auth(), ...how.headers } }).catch((cause: unknown) => {
    throw new Fault('openai-down', cause)
  })
  if (!got.ok)
    throw new Fault('openai-down', Object.assign(new Error('The box said no'), { code: `${what} ${got.status}` }))
  return got
}

export type Box = Awaited<ReturnType<typeof openBox>>
export async function openBox(signal: AbortSignal) {
  const { id } = One.parse(
    await (
      await ask(
        '',
        {
          method: 'POST',
          signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: 'kakite',
            memory_limit: '1g',
            expires_after: { anchor: 'last_active_at', minutes: STAYS_MINUTES },
            network_policy: { type: 'disabled' },
          }),
        },
        'open',
      )
    ).json(),
  )
  return {
    id,
    /** Where it lies in there. The box puts something of its own before the name. */
    async put(name: string, bytes: Uint8Array<ArrayBuffer>) {
      const form = new FormData()
      form.append('file', new Blob([bytes]), name)
      return z
        .object({ path: z.string() })
        .parse(await (await ask(`/${id}/files`, { method: 'POST', signal, body: form }, 'put')).json()).path
    },
    /** What was made in there. The one who made it sometimes forgets to say so, so nobody is asked. */
    async made(): Promise<InTheBox[]> {
      const { data } = Listed.parse(
        await (await ask(`/${id}/files?limit=${MOST_IN_A_BOX}&order=desc`, { signal }, 'list')).json(),
      )
      return data
        .filter(({ path, source }) => source !== 'user' && path.startsWith(FOLDER))
        .map(({ id: its, path, bytes, created_at: at }) => ({
          id: its,
          name: posix.basename(path),
          size: bytes ?? 0,
          at: at ?? 0,
        }))
    },
    /** Never more than `most`, whatever the list said about it. */
    async take(file: string, most: number): Promise<Buffer | undefined> {
      const got = await ask(`/${id}/files/${file}/content`, { signal }, 'take'),
        parts: Uint8Array[] = []
      let size = 0
      for await (const part of got.body ?? []) {
        size += part.length
        if (size > most) return undefined
        parts.push(part)
      }
      return Buffer.concat(parts)
    },
    /** Also when something went wrong before. */
    async throwAway() {
      await fetch(`${AT}/${id}`, { method: 'DELETE', headers: auth(), signal: AbortSignal.timeout(5_000) }).catch(
        () => undefined,
      )
    },
  }
}
