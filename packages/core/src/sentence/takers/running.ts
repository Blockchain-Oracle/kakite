// "Stop", "again", "slower", "undo": for what goes on or was just done, the newest first.
import { saidToJob } from '../../kept/job.ts'
import { saidToSigner } from '../../signing/to-sign.ts'
import { bareName } from '../../kept/thing.ts'
import type { Here, Running, Taker } from '../here.ts'

const TO_SIGNER = { stop: 'stop', again: 'again', slower: 'slower', back: 'back' } as const
const meansTo = (words: string, { is }: Running): Running['can'][number] | undefined => {
  if (is !== 'signer') return saidToJob(words)
  const said = saidToSigner(words)
  return said && said in TO_SIGNER ? TO_SIGNER[said as keyof typeof TO_SIGNER] : undefined
}
const NAMED = /^(?:please )?(?:stop|cancel|end|turn off) (?:the |my )?(.+?)(?: please)?$/
const isInBox = ({ now: { front } }: Here) => front !== 'unknown' && front.box === 'text'

export const running: Taker = ({ words }, here) => {
  const newest = here.running.toSorted((a, b) => b.at - a.at)
  for (const one of newest) {
    const does = meansTo(words, one)
    if (does && one.can.includes(does)) return { is: 'running', id: one.id, does }
  }
  // A timer that runs quietly is only stopped by its name.
  const name = NAMED.exec(bareName(words))?.[1],
    named = name ? newest.filter(({ called = [] }) => called.some((its) => bareName(its) === name)) : []
  return named.length === 1 ? { is: 'running', id: named[0]!.id, does: 'stop' } : undefined
}
/** Nobody has to think about a "stop" with nothing to stop. In a text box it's a word like any other. */
export const nothingRuns: Taker = ({ words }, here) => {
  const wanted = here.question || isInBox(here) ? undefined : saidToJob(words)
  return wanted && { is: 'nothing-runs', wanted }
}
