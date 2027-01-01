// What an app has to be able to do before Kakite can say who wrote to them there.
import type { Asks, Message, Thread, Who } from '@kakite/core/inbox/thread'
import type { Whom } from '@kakite/core/kept/lookout'
import type { Call, Run } from '../apps/look-into.ts'

export type Found = { threads: Omit<Thread, 'at' | 'app'>[]; partial?: true }
export type Reader = {
  /** Whatever could be the answer, a piece at a time. Whoever asks stops when it's enough. `me`: whom the app says they are. */
  looks: (asks: Asks, run: Run, me: string | null) => AsyncIterable<Found>
  /** As if they had opened it there, up to its last message. */ wasRead: (thread: string, last: string) => Call
  /** One of them, read again for whoever answers it. */ open: (thread: string) => Call[]
  /** What came of those, the way the agent keeps it. */ said: (
    opened: unknown[],
    me: string | null,
  ) => { about?: string; said: Message[] }
  reply: (thread: string, words: string, to: Who) => Call | undefined
  /** What these wrote since then, in as few questions as that app can be asked. */ since: (
    whom: readonly Whom[],
    since: number,
    run: Run,
    me: string | null,
  ) => Promise<Found>
  /** One conversation as it stands there now, for their own page. */ whole: (
    thread: string,
    run: Run,
    me: string | null,
  ) => Promise<Omit<Thread, 'id' | 'at' | 'app'>>
  /** Where something of theirs is now, from what the app said when it went. */ wentTo: (
    data: unknown,
    run: Run,
  ) => Promise<string | undefined>
}

/** So that no app has to answer forty questions at the same time. */
const AT_ONCE = 10
/** Each of them asked, some at a time. One that fails is left out and said, and when nothing at all came, that's no answer. */
export async function each<One, Its>(
  all: readonly One[],
  ask: (one: One) => Promise<Its>,
): Promise<{ all: Its[]; partial?: true }> {
  const came: Its[] = []
  let why: unknown
  const left = [...all.entries()],
    works = async () => {
      for (let next = left.shift(); next; next = left.shift())
        try {
          came[next[0]] = await ask(next[1])
        } catch (error) {
          why = error
        }
    }
  await Promise.all(Array.from({ length: AT_ONCE }, works))
  const its = came.filter((_, i) => i in came)
  if (why && !its.length) throw why
  return { all: its, ...(why !== undefined && { partial: true as const }) }
}
