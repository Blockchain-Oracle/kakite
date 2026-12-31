// They talk faster than anybody can sign: what's still to be signed is made short, and the signer goes on there.
import { asFault, Fault } from '../faults.ts'
import type { Theirs } from './kinds.ts'
import { isLost, toSign, written } from './lines.ts'
import type { Signing } from './signing.ts'
import type { State } from './state.ts'

export function newShorter(talk: State, { signs, asSigned, skipsAfterThis, moved }: Signing) {
  const { short, tell, change, isOver, staysHere } = talk
  /** It's signed as it is. They've seen some of these wrong, and it isn't told as if it had been right all along. */
  const isWhole = (one: Theirs) => staysHere(one) || isLost(one) || asSigned(one) !== toSign(one)
  const isShortening = () => talk.now.shortens === 'reading'

  /** What comes meanwhile, and what nobody else may read, is signed whole after it. Its words are all there. */
  return async function shorter(): Promise<void> {
    const { signer } = talk.now
    if (!signer || talk.learns || isShortening()) return
    /** What they're in the middle of is signed to its end. One whose first sign hasn't come yet still waits. */
    const isAtIt = () => signer.now.phase === 'signing' || signer.now.phase === 'waiting'
    const waiting = () => {
      const from = signer.now.at + (isAtIt() || signer.now.phase === 'done' ? 1 : 0)
      return talk.now.lines.filter(
        (one): one is Theirs => one.by === 'them' && Boolean(one.signed && one.signed.to > from),
      )
    }
    const those = waiting().filter((one) => !one.isDraft && !isWhole(one)),
      said = new Map(those.map((one) => [one.id, toSign(one)]))
    if (!those.length) return
    tell({ shortens: 'reading' })
    try {
      const { words: its, lostNot } = await short(those.map((one) => written(talk, one)).join('\n')),
        left = waiting()
      // It's over, they skipped it, or all of it has been signed by now.
      if (isOver() || talk.now.signer !== signer || !isShortening() || !left.some(({ id }) => said.has(id))) {
        if (isShortening()) tell({ shortens: undefined })
        return
      }
      // Without its "not" it could say the opposite, and here nobody reads it first.
      if (lostNot) throw new Fault('not-written')
      // One of them was heard differently meanwhile, so this says something they didn't.
      if (left.some((one) => said.has(one.id) && (said.get(one.id) !== toSign(one) || isWhole(one)))) {
        tell({ shortens: undefined })
        return await shorter()
      }
      const brief = signs(its)
      for (const one of left) {
        const again = said.has(one.id) ? brief : signs(asSigned(one))
        if (again) change<Theirs>(one.id, { signed: again })
      }
      if (brief && isAtIt()) skipsAfterThis(signer, brief.from)
      else if (brief) signer.skipTo(brief.from)
      tell({ shortens: undefined })
      moved()
    } catch (error) {
      if (isShortening()) tell({ shortens: asFault(error) })
    }
  }
}
