// One signer at a time, whoever wants one: your key, a talk, a video. Each says here what it's for, and waits or goes on when it's told to.
import type { OpenSigner } from '@kakite/core/signing/signer'
import type { ForSigner } from '@kakite/core/now/wants'
import type { Engine } from './engine.ts'

type For = Pick<ForSigner, 'id' | 'why' | 'film' | 'otherwise'> & {
  /** Somebody else has the signer, and this doesn't come back. */ lost?: () => void
}
const nobody = () => {}
/** Everything there was is signed, and more may come. */
const isQuiet = (signer: OpenSigner | undefined) => {
  const phase = signer?.now.phase
  return phase === 'done' || phase === 'words'
}

export function sharesSigner(engine: Engine, { id, why, film, otherwise, lost }: For) {
  const { first } = engine,
    want = first.want({ needs: 'signer', window: 'engine', id, why, otherwise, ...(film && { film }) })
  let signer: OpenSigner | undefined,
    /** Since when nothing came. */ quiet: number | undefined,
    /** Which sentence it's at. */ at: number | undefined,
    /** It waits because it isn't its turn. If they stopped it themselves, it isn't ours to go on with. */ isHeld = false,
    stops = nobody
  const isSigningNow = () => first.facts.now().signing?.of === id
  function carry() {
    const stands = first.stands(id)
    if (stands === 'words' || stands === 'gone') return lost?.()
    const phase = signer?.now.phase
    if (stands === 'has') {
      if (isHeld && phase === 'waiting') signer?.goOn()
      isHeld = false
    } else if (phase === 'coming' || phase === 'signing') {
      isHeld = true
      signer?.wait()
      // It's through, and by now somebody else signs in its place.
    } else if (phase === 'done' && first.turns.now().signer) lost?.()
  }
  function told() {
    const isSigning = signer?.now.phase === 'signing',
      now = isSigning ? signer?.now.at : undefined
    // One sentence is over. In between, somebody else may have the turn, so nobody is cut off in the middle.
    if (now !== at) {
      if (isSigningNow()) first.put({ signing: undefined })
      at = now
    }
    quiet = isQuiet(signer) ? (quiet ?? Date.now()) : undefined
    want.change({ quiet })
    carry()
    if (signer?.now.phase === 'signing' && !isSigningNow()) first.put({ signing: { of: id, since: Date.now() } })
  }
  const stopsTurns = first.turns.hear(carry)
  return {
    /** Whoever signs it. It comes when there's something to sign, and can be another one later. */
    with(next: OpenSigner | undefined) {
      if (next === signer) return
      stops()
      signer = next
      isHeld = false
      stops = next?.listen(told) ?? nobody
      told()
    },
    ends() {
      stops()
      stopsTurns()
      if (isSigningNow()) first.put({ signing: undefined })
      want.done()
    },
  }
}
