// Something went out through an app. Which conversation it's in now is what makes it possible to look for an answer there later, and nowhere else.
import { setTimeout as wait } from 'node:timers/promises'
import { runIn } from '../apps/asking-them.ts'
import type { Connected } from '../apps/connected.ts'
import { READERS } from './read.ts'

/** They see "Sent" after this, so nobody waits for it long. */
const WITHIN_MS = 3_000

/** It has gone, whatever happens here. */
export async function wentTo(owner: string, app: Connected, data: unknown): Promise<string | undefined> {
  const reader = READERS[app.app],
    enough = new AbortController()
  if (!reader || app.may.reads === 'never') return undefined
  const its = reader
    .wentTo(data, async ({ name, args }) => {
      const ran = await runIn(owner, app, name, args)
      return ran.worked ? ran.data : undefined
    })
    .catch(() => undefined)
  const found = await Promise.race([its, wait(WITHIN_MS, undefined, { signal: enough.signal }).catch(() => undefined)])
  enough.abort()
  return found
}
