// Somebody here learns a sign: the signer shows it to them, and what they try themselves is for nobody else.
import type { Signing } from './signing.ts'
import type { State } from './state.ts'

export function newLesson(talk: State, { sign, signs, asSigned, mayTryAgain }: Signing) {
  /** Who tried a sign, and when. What was read comes a while after the hands. */
  const tried: { from: number; to: number; got: (words: string) => void }[] = []

  function begins() {
    const { signer, lines } = talk.now,
      at = signer && signer.now.phase !== 'done' && signer.now.phase !== 'words' ? signer.now.at : Infinity
    talk.learns = {
      by: 0,
      at,
      waits: lines.flatMap((one) =>
        one.by === 'them' && one.signed && one.signed.to > at ? [{ id: one.id, words: asSigned(one) }] : [],
      ),
    }
    signer?.stop()
    return talk.learns
  }
  /** At the usual speed again, and nobody signs the rest of what it's at. */
  function stopsSigning() {
    talk.now.signer?.slower(talk.ways().slower)
    talk.now.signer?.stop()
  }
  function ends() {
    const waits = talk.learns?.waits ?? []
    talk.learns = undefined
    stopsSigning()
    for (const { id, words } of waits) sign(id, words)
  }

  return {
    /** Somebody here wants to sign something themselves. What comes back ends it. */
    teaches() {
      const mine = talk.learns ?? begins()
      mine.by += 1
      return () => {
        mine.by -= 1
        queueMicrotask(() => {
          if (!mine.by && talk.learns === mine) ends()
        })
      }
    },
    /** It's signed to them, and it's no line of the talk. */
    shows(words: string) {
      const { learns } = talk
      if (!learns || learns.shown?.words === words) return
      const its = signs(words),
        { signer } = talk.now
      if (!its || !signer) return
      signer.skipTo(its.from)
      learns.shown = { words, signer, from: its.from }
    },
    /** From its first sign. Played from what's here, so it isn't asked for once more, also when it hasn't come to its end yet. */
    showsAgain(slower = false) {
      const its = talk.learns?.shown
      if (!its) return
      if (slower) its.signer.slower(true)
      if (its.signer.now.phase === 'words') {
        mayTryAgain()
        its.signer.tryAgain()
      } else its.signer.from(its.from)
    },
    showsNothing() {
      if (!talk.learns) return
      talk.learns.shown = undefined
      stopsSigning()
    },
    /** While somebody tries a sign, what the camera reads is for this, and nobody hears it. What comes back stops that. */
    tries(got: (words: string) => void) {
      const its = { from: performance.now(), to: Infinity, got }
      tried.push(its)
      return () => {
        its.to = performance.now()
      }
    },
    isTrying: () => tried.some(({ to }) => to === Infinity),
    /** What was signed from here to there was somebody's try. One that comes too late is for nobody: it was never meant for the others. */
    takes(words: string, from: number, to: number) {
      const its = tried.findLast((one) => one.from <= to && one.to >= from)
      if (its?.to === Infinity && words.trim()) its.got(words.trim())
      return its !== undefined
    },
  }
}
