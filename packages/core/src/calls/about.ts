// What a call is about and who's in it, from their own calendar and the call's own window. Nobody is asked, and nothing
// leaves the device for it. It spells the names right in the captions, and brings up what's still open between them.
import { localTime } from '../doing/api'
import { peopleIn } from '../memory/find'
import { memoryNow } from '../memory/store'
import { plannedNow } from '../waiting/apps'

export type CallAbout = {
  /** As their calendar calls it: "Plan review with Sam and Dana". */
  title?: string
  /** The ones it knows. */
  who?: readonly string[]
  /** The app it's in. */
  where?: string
}

type Seen = { where?: string; /** What the call's window says. */ window?: string; names?: readonly string[] }

export async function aboutCall({ where, window = '', names = [] }: Seen, mayRemember: boolean): Promise<CallAbout> {
  const [event, memory] = await Promise.all([plannedNow(localTime()).catch(() => undefined), mayRemember ? memoryNow().catch(() => undefined) : undefined])
  const title = event?.title || undefined
  return { title, where, who: memory ? peopleIn(memory, [title ?? '', window, names.join(', ')]) : [] }
}

/** To spell by. The title has names in it that nothing else knows yet. */
export const spelledIn = ({ title, who = [] }: CallAbout): string[] => [...who, ...(title ? [title] : [])]
