import { Fault } from '@kakite/core/faults'
import { itBroke, kindOf, type Part } from '@kakite/server/broke'

/** Whoever runs Kakite hears about it within a minute, from the live program. */
export async function writeDown(part: Part, error: unknown) {
  // They stopped it themselves.
  if (error instanceof Fault && error.code === 'stopped') return
  const { code, at } = kindOf(error)
  console.error(part, code, at)
  try {
    await itBroke(part, code)
  } catch (also) {
    console.error('couldn’t write that down', kindOf(also).code)
  }
}
