// The computer was locked, or it slept, and since when. A Mac says so. A web page is told nothing, and then its own clock has to say it.

/** Why nobody listens any more: they pressed it, or the computer went away under them. */
export type Stopped = { why: 'said' | 'locked' | 'slept'; at: number }

/** One look at both clocks. `wall` goes on while the computer sleeps. `page` stands still then, in most browsers. */
export type Beat = { wall: number; page: number }

export const SLEPT = {
  looksEveryMs: 2_000,
  /** The one went on so much longer than the other. Setting the clock right moves it by less. */ apartMs: 30_000,
  /** Both went on. A page nobody sees is only woken once a minute, so it has to be longer than that. */ lateMs: 90_000,
}
/** When it fell asleep, or nothing. `heardAt`: the last time it heard anything at all, by the clock of the page. */
export function sleptFrom(last: Beat, now: Beat, heardAt = -Infinity): number | undefined {
  const wall = now.wall - last.wall,
    page = now.page - last.page,
    isApart = wall - page > SLEPT.apartMs,
    isLate = page > SLEPT.lateMs && heardAt <= last.page + SLEPT.looksEveryMs
  return isApart || isLate ? last.wall : undefined
}
