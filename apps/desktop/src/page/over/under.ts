// Small rules for what hangs at the notch, and what stands under the camera there.
import { type Answers } from '@kakite/core/asking/answers'
import { type FaultCode } from '@kakite/core/faults'
import { type Mark, type Unseen } from '@kakite/core/asking/seeing'
import { type Body } from '@kakite/core/kept/thing'
import { type Made } from '@kakite/ui/data/making'
import type { Line, Now, Says } from './shown.ts'

export const IN_SHORT: Partial<Record<FaultCode, string>> = {
  'no-internet': 'No internet.',
  'your-day-used': 'That’s all for today.',
  stopped: 'Not right now.',
}

export const withItsWords = ({ piece: _, ...mark }: Mark, words: string | undefined): Mark => ({
  ...mark,
  ...(words && { words }),
})
/** They're gone, or it isn't about that any more. */
export const CLOSED: Unseen = { unseen: 'closed' }
export const NONE: Answers = {
  is: 'nothing',
  from: '',
  wants: '',
  isGroup: false,
  to: [],
  offered: [],
  learned: { all: 0, same: 0 },
}

/** Beside the camera, which goes on. What hangs there already stays. */
export const withUnder =
  (under: Line | Says) =>
  (was: Now): Now =>
    was.is === 'signing' && !was.under ? { ...was, under } : was
// Closing the camera promotes what's underneath it. Drop the unsolicited
// suggestion in either position, leaving requested work in place.
export function withoutSuggestion(was: Now): Now {
  if ('automatic' in was && was.automatic) return { is: 'away' }
  if ('under' in was && was.under && 'automatic' in was.under && was.under.automatic)
    return { ...was, under: undefined }
  return was
}
export const toOf = ({ body }: Made['note']) => (body as Body<'note'>).to ?? ''
