// The place for an answer, opened by the app's own "Reply". A rule finds the button, and it's only pressed when it's surely the one.
import { replyOf } from '@kakite/core/deeds/open-reply'
import { device } from './device.ts'

/** Says whether it was pressed. The box comes a moment later. */
export async function opensReply(isAll: boolean): Promise<boolean> {
  const { presses } = device()
  if (!presses) return false
  const began = await presses.begin()
  if ('cannot' in began) return false
  const { run, app } = began
  try {
    const seen = await presses.look(run, false)
    if ('cannot' in seen) return false
    const { pieces, title } = seen.sees,
      piece = replyOf(pieces, { app, title, isAll }),
      whole = piece === undefined ? undefined : await presses.whole(run, { piece })
    if (piece === undefined || !whole) return false
    return (await presses.act(run, { does: 'press', piece, name: whole.name })).is === 'did'
  } catch {
    return false
  } finally {
    await presses.end(run, false)
  }
}
