// A question a rule understood, asked of one of their apps by our own code: who wrote, what’s on tomorrow. What comes back only goes to their own page: never to the AI, never into a list, never into the log of a job.
import { Fault } from '@kakite/core/faults'
import { runIn } from './asking-them.ts'
import { oneOf, type Connected } from './connected.ts'

export type Call = { name: string; args: Record<string, unknown> }
/** Asks the app, as them. Throws when it doesn't answer. */
export type Run = (call: Call) => Promise<unknown>

/** Only what may always be read. Where they want to be asked first, a job asks. */
const maySee = (one: Connected | undefined, apps: readonly string[]): one is Connected =>
  one !== undefined &&
  !one.isOwn &&
  one.works &&
  one.account !== null &&
  apps.includes(one.app) &&
  one.may.reads === 'always' &&
  (one.expires === undefined || one.expires > Date.now())

/** `at`: which of their connected apps. `apps`: the ones there is a reader for. `still`: looked at once more before anything goes back to them, because it took a while, and whoever disconnected it meanwhile doesn't get to see it. */
export async function lookInto(person: string, at: string, apps: readonly string[]) {
  const one = await oneOf(person, at)
  if (!maySee(one, apps)) throw new Fault('not-yours')
  return {
    one,
    run: async ({ name, args }: Call) => {
      const ran = await runIn(person, one, name, args)
      if (!ran.worked) throw new Fault('apps-down')
      return ran.data
    },
    still: async () => {
      const now = await oneOf(person, at)
      if (!maySee(now, apps) || now.account !== one.account) throw new Fault('not-yours')
    },
  }
}
