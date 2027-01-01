// What goes along with a sentence at the notch.
import type { ToWrite } from '@kakite/core/asking/writing'
import type { Signed } from '@kakite/ui/engine/signed'
import type { Selected } from '../../contract.ts'

/** How a sentence came, and what it's surely about. */
export type TakeHow = {
  target?: string | undefined
  typed?: boolean
  signed?: Signed | undefined
  wants?: ToWrite['wants'] | undefined
  about?: Selected | undefined
  /** They said I may look, or they show it to me. */ sees?: 'yes' | 'pick'
  /** They said it's no emergency. */ isSafe?: boolean
  /** Tried again: what the job was called the first time. */ as?: string | undefined
}
export type Take = (words: string, how?: TakeHow) => Promise<void>
