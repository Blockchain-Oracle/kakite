// What a signer needs to sign, and what can be seen of them from outside: which sentence they're at, and how it goes.
import type { Fault } from '../faults.ts'
import type { Signer } from '../ways.ts'
import type { Signed } from './kept-signs.ts'
import type { LineServer } from './place.ts'
import type { Part } from './to-sign.ts'

/** `film`: the sentence with this number. Without a line, films are all there is: that's how somebody else sees it, who opened a link. */
export type Opens = {
  line?: LineServer
  film: (part: number, gone: AbortSignal) => Promise<Blob>
  /** A film of this sentence that came with the app. */ own?: (part: number) => (() => Promise<Blob>) | undefined
  signer: Signer
  parts: Part[]
  slower?: boolean
  /** A talk: more comes, and the place stays this long after the last sentence. */ staysMs?: number
  /** What somebody else said is only kept as long as the talk itself. */ kept?: Signed
}
export type SignerNow = {
  /** `coming`: the words are there, and the signer isn't yet. `words`: the signer can't come, and `fault` says why. */
  phase: 'coming' | 'signing' | 'waiting' | 'done' | 'words'
  /** The sentence it's at. */
  at: number
  slower: boolean
  /** There's something to look at. */
  isThere: boolean
  /** How many there are by now. */
  of: number
  /** Nobody had a live place for us, so it comes as films, a while later. */
  isLate: boolean
  fault?: Fault | undefined
}
