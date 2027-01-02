// What they said, signed: which of the signer's sentences it became, how far behind that is, and when nobody should sign at all.
import { getPlace, leavePlace } from '../signing/place.ts'
import type { Signed } from '../signing/kept-signs.ts'
import { newSigner, type OpenSigner } from '../signing/signer.ts'
import { partsOf, secondsFor } from '../signing/to-sign.ts'
import type { Theirs } from './kinds.ts'
import { piecesOf, toSign } from './lines.ts'
import { TALK } from './numbers.ts'
import type { State } from './state.ts'

export type Signing = ReturnType<typeof newSigning>
export function newSigning(talk: State) {
  const { server, ways, tell, change, isOver } = talk
  /** What they said, signed. It's gone with the talk. */
  const signed: Signed = new Map(),
    /** Where the signer began with one that was wrong. */
    wrongAt = new Map<string, number>()
  /** Since when nobody can come and sign. -Infinity: that was long ago, or it's worth a try now. */
  let failedAt: number | undefined,
    isOnlyRead = false,
    /** When the signer is done with this one, it goes on there. */
    skips: { signer: OpenSigner; from: number; to: number } | undefined

  function sign(id: string, words: string) {
    const { learns } = talk
    if (learns) {
      learns.waits = [...learns.waits.filter((one) => one.id !== id), { id, words }]
      return
    }
    const its = signs(words)
    // A piece that was cut off it is signed with it.
    if (its)
      for (const one of piecesOf(talk.now.lines, id))
        if (one.id === id || !one.signed) change<Theirs>(one.id, { signed: its })
  }
  /** Which of the signer's sentences it became. */
  function signs(words: string): { from: number; to: number } | undefined {
    const parts = isOnlyRead ? [] : partsOf(words)
    if (!parts.length || isOver()) return undefined
    let { signer } = talk.now
    const from = signer?.parts.length ?? 0
    if (signer) signer.add(parts)
    else {
      const { signer: who, slower } = ways(),
        its = newSigner({
          line: server,
          film: (part, gone) => server.film(its.parts[part]!.signs, who, gone),
          signer: who,
          parts,
          slower,
          staysMs: TALK.placeRestsMs,
          kept: signed,
        })
      signer = its
      its.listen(moved)
      if (talk.hands === 'up') its.wait()
      tell({ signer })
    }
    if (signer.now.phase === 'words' && failedAt !== undefined && performance.now() - failedAt > TALK.signerAgainMs) {
      failedAt = undefined
      signer.skipTo(from)
    }
    moved()
    return { from, to: from + parts.length }
  }
  /** The signer went on, or couldn't. */
  function moved() {
    const { signer } = talk.now
    if (!signer) return
    if (skips && (skips.signer !== signer || signer.now.at !== skips.from)) {
      const { to, signer: its } = skips
      skips = undefined
      if (its === signer && signer.now.at < to) return signer.skipTo(to)
    }
    const { phase, at } = signer.now
    if (phase !== 'words') failedAt = undefined
    else failedAt ??= performance.now()
    const waits = phase === 'done' || phase === 'words' ? 0 : secondsFor(signer.parts.slice(skips?.to ?? at + 1)),
      // One long sentence isn't behind. With something waiting after it, what's left of it counts too.
      left = waits && waits + (1 - signer.through) * secondsFor(signer.parts.slice(Math.max(at, 0), at + 1)),
      behind = left > TALK.behindS ? left : 0
    tell({ behind, ...(!behind && talk.now.shortens !== 'reading' && { shortens: undefined }) })
  }

  return {
    wrongAt,
    sign,
    signs,
    moved,
    /** They look at this now, so what's still to be signed of the talk is left out. Its words are all there. */
    signsNow(words: string) {
      if (talk.learns) return
      const its = signs(words)
      if (its) talk.now.signer?.skipTo(its.from)
    },
    /** Something Kakite says itself, when they press for it. What somebody said comes first. */
    tells(words: string) {
      if (!talk.learns) signs(words)
    },
    /** What's signed when it comes later, or once more. */
    asSigned(one: Theirs) {
      const at = wrongAt.get(one.id),
        { signer } = talk.now
      return at !== undefined && signer && at <= signer.now.at ? `${TALK.correction} ${toSign(one)}` : toSign(one)
    },
    /** What it's at is signed to its end, and then it goes on at `to`. */
    skipsAfterThis(signer: OpenSigner, to: number) {
      skips = { signer, from: signer.now.at, to }
    },
    /** Something will be signed in a moment. */
    getReady() {
      // Whoever only reads leaves it for somebody else.
      if (!isOnlyRead) void getPlace(server, ways().signer)
    },
    /** Whatever went wrong before, now it's worth a try. */
    mayTryAgain() {
      if (failedAt !== undefined) failedAt = -Infinity
    },
    /** These once more, the way they were said. It was signed before, so it's still here. */
    onceMore(these: readonly Theirs[]) {
      const from = talk.now.signer?.parts.length
      for (const one of these) {
        wrongAt.delete(one.id)
        sign(one.id, toSign(one))
      }
      // Whoever is still in the middle of something begins at the first of them.
      if (from !== undefined) talk.now.signer?.skipTo(from)
    },
    /** They'd rather read it for now, so nobody signs and no place is taken for it. */
    reads(is: boolean) {
      if (is === isOnlyRead || isOver()) return
      isOnlyRead = is
      const { signer } = talk.now
      if (is) leavePlace()
      if (!is || !signer) return
      signer.close(0)
      signed.clear()
      wrongAt.clear()
      leavePlace()
      tell({
        signer: undefined,
        behind: 0,
        lines: talk.now.lines.map((one) => (one.by === 'them' ? { ...one, signed: undefined } : one)),
      })
    },
    /** `signer`: whoever signed until now. */
    close(signer: OpenSigner | undefined) {
      signer?.close(0)
      // One that only rested for the next sentence is free for somebody else now.
      leavePlace()
      signed.clear()
    },
  }
}
