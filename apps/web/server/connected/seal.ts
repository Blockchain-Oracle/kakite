// Proof that a card is the one our server laid out, for this browser, a moment ago. Nothing about it is kept here:
// the card carries it all, and one changed letter makes the proof worthless.
import { CARD_LASTS_MS } from '@app/core/constants/connected'
import type { Act, Field } from '@app/core/connected/act'
import type { Values } from './values.ts'

export type Laid = {
  id: string
  person: string
  /** The permission it uses. */
  account: string
  /** The action, by its name in the catalogue. */
  slug: string
  app: Act['app']
  title: string
  press: Act['press']
  values: Values
  fields: Field[]
  zone: string
  /** When it was first laid out. A change by hand doesn't make it any younger. */
  since: number
  /** Until when it can be pressed. */
  until: number
}
type Sign = (value: string) => string
type IsSame = (one: string, other: string) => boolean

/** Said in what's signed, so nothing else we ever sign can pass for a card. */
const WHAT = 'act '

export function asAct(laid: Omit<Laid, 'until' | 'since'> & { since?: number }, sign: Sign, now = Date.now()): Act {
  const { id, app, title, press, fields } = laid
  const body = Buffer.from(JSON.stringify({ ...laid, since: laid.since ?? now, until: now + CARD_LASTS_MS } satisfies Laid)).toString('base64url')
  return { kind: 'act', id, app, title, press, fields, seal: `${body}.${sign(WHAT + body)}` }
}

/** What was laid out, or nothing if it isn't ours. Whether it's too old is for whoever asks. */
export function laidIn(seal: string, sign: Sign, isSame: IsSame): Laid | undefined {
  const [body, mark, ...rest] = seal.split('.')
  if (!body || !mark || rest.length > 0 || !isSame(mark, sign(WHAT + body))) return undefined
  return JSON.parse(Buffer.from(body, 'base64url').toString()) as Laid
}
