// Fills in the form in front of them: looks at it, writes what it knows into its boxes, leaves the rest to them with a ring, and presses the last button after their yes.
// Everything is decided on this device, by the rules in `core/forms`. Nothing of it goes to a server or an AI.
import { isSameText, type Presses } from '@kakite/core/deeds/pressing'
import { formIn, mayPress, newIn, planOf, type Form } from '@kakite/core/forms/form'
import { isKind, type Mine } from '@kakite/core/kept/kept'
import { newStore } from '@kakite/core/store'
import { device } from './device.ts'
import type { Engine } from './engine.ts'

/** So often it looks which of their boxes have something in them. */
const LOOKS_MS = 400,
  /** And after this long without one, they've left it. Guess. */
  LEFT_MS = 15 * 60_000

export type FormIs =
  | { is: 'looks' }
  | { is: 'fills' }
  /** `isAway`: another window is in front of it. */
  | { is: 'yours'; left: number; isAway: boolean }
  | { is: 'ready'; button: string }
  /** Nothing is left but a button that's never Kakite's, or none at all. */
  | { is: 'full'; button?: string }
  | { is: 'presses'; button: string }
  | { is: 'says'; says: string }
  /** `noForm`: then it may have been meant as words. */
  | { is: 'cannot'; why: string; noForm?: true }
export type FormNow = { id: string; /** It can still be taken out again. */ undo?: () => void } & FormIs
type Wrote = { label: string; words: string }

const NO_FORM = 'I don’t see a form here.',
  NOTHING = 'There’s nothing in it I know.',
  GONE = 'That form isn’t in front any more.',
  NOT_HERE = 'I can only do that on a Mac.'
const big = (words: string) => words[0]!.toUpperCase() + words.slice(1)

export function newForm(engine: Engine) {
  const now = newStore<FormNow | undefined>(undefined)
  let wrote: Wrote[] = [],
    looks: ReturnType<typeof setInterval> | undefined,
    gone: ReturnType<typeof setTimeout> | undefined
  const stands = (id: string) => now.now()?.id === id,
    /** What was going on before this is over, and nothing of it changes what's there now. */
    put = (id: string, its: FormIs) => {
      const was = now.now()
      if (was?.id === id) now.set({ id, ...(was.undo && { undo: was.undo }), ...its })
    }
  const over = () => {
    clearInterval(looks)
    clearTimeout(gone)
    void device()
      .presses?.yours('', [])
      .catch(() => {})
    now.set(undefined)
  }
  engine.me.whenLeft(over)
  /** They're still at it. */
  const stays = () => {
    clearTimeout(gone)
    gone = setTimeout(over, LEFT_MS)
  }

  /** Everything they filled in themselves has gone in. */
  const ready = (id: string, button: Form['button']) =>
    put(
      id,
      button && mayPress(button.name)
        ? { is: 'ready', button: button.name }
        : { is: 'full', ...(button && { button: button.name }) },
    )
  function watch(id: string, presses: Presses, button: Form['button']) {
    stays()
    looks = setInterval(async () => {
      const its = await presses.left().catch(() => undefined),
        was = now.now()
      if (!its || was?.id !== id || was.is !== 'yours') return
      // They sent it themselves, or went somewhere else with it.
      if (its.is === 'gone') return over()
      const left = its.is === 'here' ? its.left : was.left,
        isAway = its.is === 'away'
      if (left === was.left && isAway === was.isAway) return
      stays()
      if (left) return put(id, { is: 'yours', left, isAway })
      clearInterval(looks)
      ready(id, button)
    }, LOOKS_MS)
  }

  /** `did`: something of theirs went in, so it can be taken out again. */
  async function fillIn({ did, undo }: { did: () => void; undo: () => void }) {
    over()
    wrote = []
    const id = crypto.randomUUID(),
      { presses } = device(),
      cannot = (why: string, noForm?: true) => put(id, { is: 'cannot', why, ...(noForm && { noForm }) })
    now.set({ id, is: 'looks' })
    if (!presses) return cannot(NOT_HERE)
    const began = await presses.begin()
    if ('cannot' in began) return cannot(began.cannot)
    const { run } = began
    try {
      const [seen, person, all] = await Promise.all([
        presses.look(run, false),
        engine.me.somebody().catch(() => null),
        engine.things.now().catch((): Mine[] => []),
      ])
      if (!stands(id)) return
      if ('cannot' in seen) return cannot(seen.cannot)
      const form = formIn(seen.sees)
      if (!form) return cannot(NO_FORM, true)
      const { fills, yours } = planOf(form, {
        name: person?.name,
        email: person?.email,
        saved: all.filter(isKind('text')).map(({ words, body }) => ({ name: body.name, words })),
      })
      if (!fills.length && !form.fields.some((one) => !one.isEmpty)) return cannot(NOTHING)
      put(id, { is: 'fills' })
      for (const { piece, words } of fills) {
        const how = await presses.act(run, { does: 'write', piece, words, isFind: false })
        if (!stands(id)) return
        if (how.is === 'did') {
          wrote.push({ label: seen.sees.pieces[piece]!.words, words })
          if (wrote.length > 1) continue
          did()
          now.set({ ...now.now()!, undo })
        } else if (how.is === 'stop' && !how.isOnlyThis) return cannot(how.why)
        // It didn't go in, so it's one more for them.
        else yours.push([piece])
      }
      yours.sort(([a = 0], [b = 0]) => a - b)
      if (!yours.length) return ready(id, form.button)
      await presses.yours(run, yours)
      // They closed it meanwhile.
      if (!stands(id)) return void presses.yours('', [])
      put(id, { is: 'yours', left: yours.length, isAway: false })
      watch(id, presses, form.button)
    } catch {
      cannot(GONE)
    } finally {
      await presses.end(run, false).catch(() => {})
    }
  }

  /** They've said yes. The button is looked for once more, by its name: the page may look different by now. */
  async function press() {
    const was = now.now(),
      { presses } = device()
    if (was?.is !== 'ready' || !presses) return
    const { id, button } = was,
      cannot = (why: string) => put(id, { is: 'cannot', why })
    now.set({ id, is: 'presses', button })
    const began = await presses.begin()
    if ('cannot' in began) return cannot(began.cannot)
    const { run, app, isBrowser } = began
    try {
      const seen = await presses.look(run, false)
      if ('cannot' in seen) return cannot(seen.cannot)
      const { pieces } = seen.sees,
        piece = pieces.findLastIndex(({ is, words }) => is === 'button' && words.trim() === button),
        whole = piece === -1 || !formIn(seen.sees) ? undefined : await presses.whole(run, { piece })
      if (!whole || !mayPress(whole.name)) return cannot(GONE)
      const how = await presses.act(run, { does: 'press', piece, name: whole.name })
      if (how.is !== 'did') return cannot(how.is === 'stop' ? how.why : GONE)
      const after = await presses.look(run, false).catch(() => undefined),
        says = after && 'sees' in after ? newIn(pieces, after.sees.pieces) : undefined
      put(id, {
        is: 'says',
        says: says ? `Pressed. ${big(isBrowser ? 'the page' : app)} says: “${says}”` : 'Pressed.',
      })
    } catch {
      cannot(GONE)
    } finally {
      await presses.end(run, false).catch(() => {})
      void presses.yours('', []).catch(() => {})
    }
  }

  /** What they changed since then stays: only exactly our own words come out. */
  async function empties(): Promise<boolean> {
    const { presses } = device(),
      mine = wrote
    over()
    wrote = []
    const began = mine.length ? await presses?.begin() : undefined
    if (!presses || !began || 'cannot' in began) return false
    const { run } = began
    try {
      const seen = await presses.look(run, false)
      if ('cannot' in seen) return false
      let all = true
      for (const { label, words } of mine) {
        const its = seen.sees.pieces.flatMap((one, piece) =>
            one.words === label && one.now !== undefined ? [{ now: one.now, piece }] : [],
          ),
          ours = its.find((one) => isSameText(one.now, words))
        // They've changed it since, so it's theirs now.
        if (its.length && !ours) continue
        if (!ours || (await presses.act(run, { does: 'empty', piece: ours.piece, words })).is !== 'did') all = false
      }
      return all
    } catch {
      return false
    } finally {
      await presses.end(run, false).catch(() => {})
    }
  }
  /** One last word about it. */
  const says = (words: string) => now.set({ id: crypto.randomUUID(), is: 'says', says: words })
  return { now, fillIn, press, over, empties, says }
}
