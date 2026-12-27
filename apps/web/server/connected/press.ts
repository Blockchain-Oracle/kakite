// From something the brain wants done to a card, and from a press on that card to the app. Between the two stands a person.
import 'server-only'
import { randomUUID } from 'node:crypto'
import type { Act, ChangedAct, ChangeRequest, WentHow } from '@app/core/connected/act'
import { CARD_KEPT_MS } from '@app/core/constants/connected'
import { SigningError } from '@app/core/signing/contract'
import { isSame, sign } from '../access'
import { connections, ledger, pressed } from '../db'
import type { Who } from '../ledger'
import { actionNamed, appNamed, composio } from './apps'
import { AppError } from './composio'
import { fieldsAgain, fieldsOf, IS_CODE, REACHES } from './fields'
import { titleOf, pressOf } from './labels'
import { linkIn } from './link'
import type { Sources } from './origins'
import { asAct, type Laid, laidIn } from './seal'
import { fits, leavesOf, TAG, type Values, withOne } from './values'

type Wanted = { person: string; slug: string; given: Values; sources: Sources }

/** A card, or what's wrong with it in words the brain can do something about. */
export async function layOutAct({ person, slug, given, sources }: Wanted): Promise<{ act: Act } | { wrong: string[] }> {
  const action = await actionNamed(slug)
  const mine = action && connections().of(person).find(({ app }) => app === action.app)
  const app = action && (await appNamed(action.app))
  if (!action || !mine || !app) return { wrong: [`There is no action "${slug}" in an app they connected.`] }
  if (action.weight !== 'change') return { wrong: [action.weight === 'never' ? `"${slug}" deletes or pays, and that is never done here.` : `"${slug}" only looks. Use it to look.`] }
  const checked = fits(action.takes, given)
  if (!checked.isFine) return checked
  const { values } = checked
  // Words for a person have no page code in them, and nobody would see what it hides.
  if (leavesOf(action.takes, values).some(({ value }) => typeof value === 'string' && TAG.test(value))) return { wrong: ['Write plain words, without any HTML.'] }
  const press = pressOf(slug, action.app)
  const fields = fieldsOf(action.takes, values, sources, press === 'change')
  const madeUp = fields.filter(({ origin, text, isUsual }) => origin === 'nowhere' && !isUsual && (REACHES.test(text) || IS_CODE.test(text)))
  if (madeUp.length > 0) return { wrong: madeUp.map(({ path, text }) => `${path.join('.')}: "${text}" is in nothing you were shown. Look for the right one, or ask them.`) }
  return { act: asAct({ id: randomUUID(), person, account: mine.account, slug, app: { slug: app.slug, name: app.name, site: app.site }, title: titleOf(action.name, app.name), press, values, fields, zone: sources.zone }, sign) }
}

function laidFor(person: string, seal: string): Laid {
  const laid = laidIn(seal, sign, isSame)
  if (!laid || laid.person !== person || Date.now() > laid.since + CARD_KEPT_MS) throw new SigningError('unknown')
  return laid
}

/** As the app wants it: a number is no text, and a choice is one of its own. */
function typedAs(laid: Laid, { path, text }: Pick<ChangeRequest, 'path' | 'text'>) {
  const box = laid.fields.find((field) => field.path.length === path.length && field.path.every((step, i) => step === path[i]))?.box
  if (!box || box === 'fixed') throw new SigningError('unknown')
  return box === 'yes-no' ? text === 'true' : box === 'number' ? Number(text) : text
}

/** They changed something on the card by hand. Everything is checked again and it gets a new seal, under the same number. */
export async function changeAct(person: string, { seal, path, text }: ChangeRequest): Promise<ChangedAct> {
  const laid = laidFor(person, seal)
  const action = await actionNamed(laid.slug)
  if (!action) throw new SigningError('unknown')
  const checked = fits(action.takes, withOne(laid.values, path, typedAs(laid, { path, text })))
  if (!checked.isFine) return { wrong: checked.wrong[0] ?? '' }
  const { until: _, ...same } = laid
  return { act: asAct({ ...same, values: checked.values, fields: fieldsAgain(action.takes, checked.values, laid.zone, laid.fields, path) }, sign) }
}

/** They pressed. It happens now, once, exactly as it stood there. */
export async function doAct(who: Who, seal: string, isAgain = false): Promise<WentHow> {
  const laid = laidFor(who.person, seal)
  if (Date.now() > laid.until && !isAgain) return { how: 'late' }
  const all = connections().of(who.person)
  // They connected it again since. They were told, and looked it over.
  const mine = all.find(({ account }) => account === laid.account) ?? (isAgain ? all.find(({ app }) => app === laid.app.slug) : undefined)
  const action = await actionNamed(laid.slug)
  if (!mine || !action) return { how: 'ended' }
  const refused = ledger().countUse('apps', who)
  if (refused) throw new SigningError(refused)
  const before = pressed().start(laid.id, isAgain)
  if (before) return { how: before }
  try {
    const answer = await composio().run(mine.session, action, laid.values)
    pressed().end(laid.id, 'done')
    connections().used(mine.account)
    return { how: 'done', link: linkIn(answer, laid.app.site) }
  } catch (error) {
    // Anything we didn't expect may have come after it was sent off.
    const why = error instanceof AppError ? error.why : 'unsure'
    if (why === 'unsure') pressed().end(laid.id, 'unsure')
    else pressed().reset(laid.id)
    return { how: why }
  }
}
