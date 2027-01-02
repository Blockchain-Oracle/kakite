// "Sign me the letter from Harbor Garages." Everything in one mailbox that this one person or company wrote in, read or not, as conversations. It only ever goes to their own page.
import type { FromWhom } from '@kakite/core/inbox/papers'
import { lettersBy, type ToLetters } from '@kakite/core/inbox/letters'
import type { Inbox } from '@kakite/core/inbox/thread'
import { lookInto } from '../apps/look-into.ts'
import { AN_ADDRESS, readAll } from './gmail.ts'
import { nameIn } from './heaps.ts'

/** The newest come first. Whoever wants an older one says what it was about. */
const LOOKS_AT = 10

/** For a question to Gmail. Nothing, when nobody is left to look for. */
export const fromIn = (of: FromWhom) => {
  if ('name' in of) return nameIn(of.name)
  const all = of.addresses.filter((one) => AN_ADDRESS.test(one))
  return all.length ? `{${all.map((one) => `from:${one}`).join(' ')}}` : undefined
}

export async function lettersFor(person: string, { at, of }: ToLetters): Promise<Inbox> {
  const { one, run, still } = await lookInto(person, at, ['gmail']),
    from = fromIn(of)
  if (!from) return { threads: [] }
  const { threads, partial } = readAll(
    await run({ name: 'GMAIL_LIST_THREADS', args: { query: from, max_results: LOOKS_AT, verbose: true } }),
    one.as.who,
    // Theirs can lie far behind what was written since.
    Infinity,
  )
  await still()
  return {
    threads: lettersBy(
      threads.map((thread) => ({ ...thread, at: one.id, app: one.app })),
      of,
    ),
    ...(partial && { partial }),
  }
}
