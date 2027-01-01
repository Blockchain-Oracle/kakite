// The keys. One starts Kakite, the same one with Shift puts the last thing in again, and Escape is only ours while Kakite is there.
import type { Key, KeyNow } from '@kakite/core/device/device'
import { keep, kept } from './kept.ts'
import { learnKey, listenForKeys, nameKeys } from './mac.ts'
import { tell } from './tell.ts'
import { kakiteWindow } from './window.ts'

const SHIFT = 512,
  OPTION = 2048,
  CONTROL = 4096,
  COMMAND = 256
const ESCAPE: Key = { code: 53, with: 0 }
const SPACE = 49,
  SLASH = 44,
  K = 40
/** Tried in this order, for somebody whose key is taken. */
const OTHERS: Key[] = [
  { code: SPACE, with: OPTION },
  { code: SPACE, with: CONTROL + OPTION },
  { code: SLASH, with: OPTION },
  { code: K, with: CONTROL + OPTION },
  { code: SPACE, with: COMMAND + OPTION },
]
const SHOWN = 3
/** Once can be chance: a message that arrives in the same moment. */
const SURE_AFTER = 2

export type KeyName = 'sign' | 'again' | 'stop'
let isThere = false,
  isLearning = false

function listen() {
  const { key } = kept()
  // While they choose another one, the old one mustn't start anything.
  return listenForKeys(
    isLearning
      ? []
      : [
          { name: 'sign', ...key },
          ...(key.with & SHIFT ? [] : [{ name: 'again', code: key.code, with: key.with + SHIFT }]),
          ...(isThere ? [{ name: 'stop', ...ESCAPE }] : []),
        ],
  )
}
export const startKeys = () => listen()
export const holdEscape = (on: boolean) => {
  if (on === isThere) return
  isThere = on
  void listen()
}
export async function learn(on: boolean) {
  isLearning = on
  await listen()
  await learnKey(on)
}

export async function keyNow(): Promise<KeyNow> {
  const { key, also, keepsKey } = kept()
  const [named] = await nameKeys([key])
  return { ...key, says: named?.says ?? [], also: also && also.times >= SURE_AFTER && !keepsKey ? also.app : undefined }
}
const say = async () => tell(kakiteWindow(), 'key', await keyNow())

export async function setKey(key: Key) {
  keep({ key: { code: key.code, with: key.with }, also: undefined, keepsKey: undefined })
  await listen()
  await say()
}
export async function keepKey() {
  keep({ keepsKey: true })
  await say()
}
export async function freeKeys() {
  const { key } = kept()
  return (await nameKeys(OTHERS.filter(({ code, with: held }) => code !== key.code || held !== key.with)))
    .filter(({ isTaken }) => !isTaken)
    .slice(0, SHOWN)
}

/** Another app opened a window right after our key. */
export function alsoOpened(app: string) {
  const { also, keepsKey } = kept()
  if (keepsKey) return
  keep({ also: also?.app === app ? { app, times: also.times + 1 } : { app, times: 1 } })
  void say()
}
