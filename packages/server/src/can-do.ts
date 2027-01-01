// What I could do in an app, in words that people use, shown before they connect it. The app's own list says "Get board by list id".
import type { Could } from '@kakite/core/apps/app'
import { z } from 'zod'
import { could } from './apps/which-apps.ts'
import { giveBack, take, type Asker } from './limits.ts'
import { ask, atMost, type Model } from './openai.ts'

const WORDER: Model = 'gpt-6-luna',
  MOST = 400,
  WITHIN_MS = 4_000,
  MOST_SHOWN = 3,
  LONGEST = 48
const RULES = `You're shown what an assistant can do in one app, by the names its maker gave. Say it for the person who's about to connect that app, in the plainest everyday English: English may be their second language.
"looks": up to three things that can be looked up there. "changes": up to three things that can be made, changed or sent there. Take what most people would want most, never the technical ones.
Each is two to five words, starts with a verb, and has no full stop: "Read your emails", "Send emails", "Put events in your calendar". Say only what's really in the list. A list that's empty stays empty.`
const Words = z.strictObject({ looks: z.array(z.string()), changes: z.array(z.string()) })

const short = (some: string[]) =>
  some
    .map((one) => one.trim().replace(/\.$/, ''))
    .filter((one) => one && one.length <= LONGEST)
    .slice(0, MOST_SHOWN)

/** The same for everybody, so it's asked once. */
const said = new Map<string, Could>(),
  MOST_KEPT = 500
export async function canDo(who: Asker, app: string): Promise<Could> {
  const names = await could(app),
    had = said.get(app)
  if (had) return had
  const asked = `The app: ${app}\nLooks things up:\n${names.looks.join('\n') || 'nothing'}\n\nMakes or changes things:\n${names.changes.join('\n') || 'nothing'}`,
    dear = atMost(WORDER, RULES.length + asked.length, MOST)
  try {
    const held = await take(who, 'thinking', dear)
    let micros = 0
    try {
      const words = await ask({
        model: WORDER,
        rules: RULES,
        asked,
        answer: Words,
        name: 'can_do',
        person: who.id,
        most: MOST,
        signal: AbortSignal.timeout(WITHIN_MS),
        cost: (paid) => {
          micros += paid
        },
      })
      // It only ever finds words for what's there, and never adds a thing.
      const its: Could = {
        looks: names.looks.length ? short(words.looks) : [],
        changes: names.changes.length ? short(words.changes) : [],
        many: names.many,
      }
      if (said.size >= MOST_KEPT) said.delete(said.keys().next().value!)
      said.set(app, its)
      return its
    } finally {
      await giveBack(held, who.id, micros, micros)
    }
  } catch {
    return { ...names, looks: names.looks.slice(0, MOST_SHOWN), changes: names.changes.slice(0, MOST_SHOWN) }
  }
}
