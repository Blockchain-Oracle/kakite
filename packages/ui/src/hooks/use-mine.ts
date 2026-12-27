import { type Mine, mineFrom, NOTHING_YET } from '@app/core/mine/contract'
import { type Correction, correctionIn, secondTime } from '@app/core/mine/words'
import { keepNow, keptNow, useKept } from './use-kept'

const MINE = 'mine'

let last: { kept: string; mine: Mine } = { kept: '', mine: NOTHING_YET }
const read = (kept: string) => {
  if (last.kept !== kept) last = { kept, mine: mineFrom(kept) }
  return last.mine
}

/** What they taught it, this moment. */
export const mineNow = () => read(keptNow('device', MINE))
export const keepMine = (mine: Mine) => keepNow('device', MINE, mine === NOTHING_YET ? '' : JSON.stringify(mine))
export const changeMine = (change: (now: Mine) => Partial<Mine>) => {
  const now = mineNow()
  keepMine({ ...now, ...change(now) })
}

/** They put something right by hand. If it's worth asking about, this is what to ask. */
export function noticeFix(before: string, after: string): Correction | undefined {
  const { isAgain, fixed } = secondTime(before, after, mineNow().fixed)
  if (fixed !== mineNow().fixed) changeMine(() => ({ fixed: [...fixed] }))
  return correctionIn(before, after) ?? isAgain
}

/** The same on every screen that shows it, in both windows of the Mac app too. */
export function useMine(): Mine {
  const [kept] = useKept('device', MINE)
  return read(kept)
}
