// "Which evening can you come?" went to three people at once. Who of them has answered? Looked for like a letter somebody waits for: often in the first hours, and then less and less. Only when they did is kept, and nothing of what they wrote.
import { answerTo } from '@kakite/core/inbox/round'
import { isMail } from '@kakite/core/apps/app'
import type { Connected } from '../apps/connected.ts'
import { lookInto } from '../apps/look-into.ts'
import type { Row } from '../cards/row.ts'
import { READERS } from './read.ts'

/** With all of them in one look. An email about something else isn't an answer to this one. */
export async function whoAnswered(owner: string, { id, app }: Connected, rows: readonly Row[]) {
  const { one, run, still } = await lookInto(owner, id, Object.keys(READERS)),
    { threads } = await READERS[app]!.since(
      rows.map(({ to, place }) =>
        isMail(app) ? { address: to[0]?.address?.toLowerCase() } : { chat: String(place.thread) },
      ),
      Math.min(...rows.map(({ stoodAt }) => stoodAt.getTime())),
      run,
      one.as.who,
    )
  await still()
  return rows.flatMap((row) => {
    const its = threads.find((thread) => thread.id === String(row.place.thread)),
      last = its && answerTo(its.said, row.stoodAt.getTime()).at(-1)
    return last ? [{ row, came: last.at }] : []
  })
}
