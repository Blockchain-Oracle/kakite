// What they asked for that happens on this very Mac. Each says what's different now, and what puts it back.
import { ABILITIES, Cannot, type Ability, type Did, type With } from '@kakite/core/abilities'
import { randomUUID } from 'node:crypto'
import { appsHere, captions, dark, openThis, quitApp, showApps, softer, sound, windowsBefore, windowsBeside } from './mac.ts'

/** New each time Kakite starts, so nothing that was asked for yesterday happens today. */
export const ITS_NAME = randomUUID()

const and = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? ''))
const none = (names: string[]) => { if (names.length) throw new Cannot(`${and(names)} ${names.length > 1 ? 'aren’t' : 'isn’t'} open.`) }

/** Using another app goes step by step, and has a file of its own. */
type Own = Exclude<Ability, 'use'>
const DOES: { [Name in Own]: (what: With<Name>) => Promise<Did> } = {
  async sound(to) {
    const it = await sound(to)
    if (!it) throw new Cannot('What plays the sound here has its own knob, so I can’t change it.')
    return { said: it.off ? 'The sound is off' : `The sound is at ${it.now}`, undo: { does: 'sound', with: { to: it.was, off: it.wasOff } } }
  },
  async softer({ how }) {
    const { was, now } = await softer(how)
    return { said: now ? `The screen is softer, ${Math.round(now)} of 100` : 'The screen is as always', undo: { does: 'softer', with: { how: was } } }
  },
  async dark({ on }) {
    const it = await dark(on)
    if (it?.now !== on) throw new Cannot('This Mac didn’t let me. It’s in System Settings, under Appearance.')
    return { said: it.was === on ? `It’s ${on ? 'dark' : 'light'} already` : `Everything is ${on ? 'dark' : 'light'}`, ...(it.was !== on && { undo: { does: 'dark', with: { on: it.was } } }) }
  },
  async captions(to) {
    const it = await captions(to)
    if ((to.on !== undefined && it.on !== to.on) || (to.size !== undefined && Math.abs(it.size - to.size) > 1)) throw new Cannot('This Mac didn’t let me. It’s in System Settings, under Accessibility and then Captions.')
    return { said: `Captions are ${it.on ? 'on' : 'off'}${to.size === undefined ? '' : `, ${it.size} percent of their usual size`}. Only in apps that follow the Mac’s own setting, such as TV and Safari`, undo: { does: 'captions', with: { on: it.wasOn, size: it.was } } }
  },
  async open({ what }) {
    const { opened, isFar } = await openThis(what)
    if (isFar) throw new Cannot('That file could do something by itself, so please open it yourself.')
    if (!opened) throw new Cannot(`I didn’t find “${what}” on this Mac.`)
    return { said: `${opened} is open` }
  },
  async apps() {
    const { front, open, hidden, all } = await appsHere()
    return { said: JSON.stringify({ in_front: front, open, hidden, installed: all }) }
  },
  async hide({ all_but, these }) {
    const { did, notThere } = await showApps({ names: all_but ?? these ?? [], isAllBut: !these?.length, hides: true })
    none(notThere)
    return { said: did.length ? `${and(did)} ${did.length > 1 ? 'are' : 'is'} out of the way` : 'There was nothing to hide', ...(did.length && { undo: { does: 'show', with: { these: did } } }) }
  },
  async show({ these }) {
    const { did, notThere } = await showApps({ names: these, isAllBut: false, hides: false })
    none(notThere)
    return { said: did.length ? `${and(did)} ${did.length > 1 ? 'are' : 'is'} back` : 'They weren’t hidden', ...(did.length && { undo: { does: 'hide', with: { these: did } } }) }
  },
  async quit({ what }) {
    const { name, isGone } = await quitApp(what)
    if (!name) throw new Cannot(`${what} isn’t open.`)
    if (!isGone) throw new Cannot(`${name} is still open. It may be asking you about something that isn’t saved.`)
    return { said: `${name} is closed`, undo: { does: 'open', with: { what: name } } }
  },
  async beside({ left, right }) {
    const { done, why, name = '' } = await windowsBeside(left, right)
    if (why === 'notAllowed') throw new Cannot(`The Mac doesn’t let me move the windows of ${name} yet. Switch on “Put my words in the box” in You, and I can.`)
    if (why) throw new Cannot(why === 'notThere' ? `${name} isn’t open.` : why === 'noWindow' ? `${name} has no window open.` : `${name} doesn’t let its window be moved. It may fill the whole screen.`)
    return { said: `${and(done)} are beside each other`, undo: { does: 'as_before', with: {} } }
  },
  async as_before() {
    const done = await windowsBefore()
    if (!done.length) throw new Cannot('I don’t know any more where they were.')
    return { said: `${and(done)} are back where they were` }
  },
}

/** Our server asked for it, and it's still held to what each of them takes. */
export async function doHere(name: Own, what: Record<string, unknown>): Promise<{ did: Did } | { cannot: string }> {
  const takes = Object.hasOwn(ABILITIES, name) ? ABILITIES[name].with.safeParse(what) : undefined
  if (!takes?.success) return { cannot: 'I didn’t understand how.' }
  try { return { did: await (DOES[name] as (what: unknown) => Promise<Did>)(takes.data) } } catch (error) { return { cannot: error instanceof Cannot ? error.message : 'It didn’t work on this Mac.' } }
}
