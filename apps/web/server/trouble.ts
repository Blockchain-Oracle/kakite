import { Fault } from '@kakite/core/faults'
import { itBroke, kindOf, type Part } from '@kakite/server/broke'
import { tellRunners } from './mail.tsx'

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
