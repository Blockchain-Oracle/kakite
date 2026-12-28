import { Fault } from '@kakite/core/faults'
import { itBroke, type Part } from '@kakite/server/broke'
import { tellRunners } from './mail.tsx'

const PLACES_SHOWN = 6
const codeIn = (error: unknown) => (error as { code?: unknown } | undefined)?.code

/** Never the message, not even in our own log: the database repeats what it was given in there, and that's somebody's words. */
function kindOf(error: unknown) {
  if (!(error instanceof Error)) return { code: 'unknown', at: [] }
  return {
    code: [error.name, codeIn(error), codeIn(error.cause)].filter(Boolean).join(' '),
    at: (error.stack ?? '').split('\n').map((line) => line.trim()).filter((line) => line.startsWith('at ')).slice(0, PLACES_SHOWN),
  }
}

/** Whoever runs Kakite hears about it, once for each kind of trouble. */
export async function writeDown(part: Part, error: unknown) {
  // They stopped it themselves.
  if (error instanceof Fault && error.code === 'stopped') return
  const { code, at } = kindOf(error)
  console.error(part, code, at)
  try {
    if (await itBroke(part, code)) await tellRunners(part, code)
  } catch (also) {
    console.error('couldn’t write that down', kindOf(also).code)
  }
}
