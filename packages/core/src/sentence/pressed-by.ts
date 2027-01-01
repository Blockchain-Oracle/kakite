// Whatever can be pressed can be signed. This says which button somebody's words are for, without asking anybody.
import { bareName } from '../kept/thing.ts'
import { saysYes } from '../kept/job.ts'

/** Only "no", and nothing that says what happens instead. */
export const saysNo = (words: string) => A_NO.includes(bareName(words))
const A_NO = ['no', 'no thanks', 'no thank you', 'not now', 'not yet', 'later', 'maybe later']

/** `buttons`: what stands on them, the yes first. A plain yes or no only counts when they were asked something. */
export function pressedBy(
  words: string,
  { buttons, isAsked }: { buttons: readonly string[]; isAsked: boolean },
): number | undefined {
  const said = bareName(words),
    names = buttons.map(bareName)
  if (!said) return undefined
  const same = names.indexOf(said)
  if (same >= 0) return same
  // "Never" is enough for "Never in Zoom", unless another button begins with it too.
  const begins = names.flatMap((name, at) => (name.startsWith(`${said} `) ? [at] : []))
  if (begins.length === 1) return begins[0]
  if (!isAsked) return undefined
  if (saysYes(words)) return 0
  return A_NO.includes(said) && buttons.length === 2 ? 1 : undefined
}
