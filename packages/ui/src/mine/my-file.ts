import { CHOICES, type Choices, pack } from '@app/core/mine/move'
import { keptNow } from '../hooks/use-kept'
import { mineNow } from '../hooks/use-mine'

/** Everything they taught it, as the file *Your words* opens on another computer. */
export function myFile(name: string) {
  const choices: Choices = Object.fromEntries(CHOICES.map((key) => [key, keptNow('device', key)]).filter(([, value]) => value))
  return new File([pack(mineNow(), choices)], `${name}.json`, { type: 'application/json' })
}
