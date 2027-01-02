// "Send", with the words already in a box in another app. The box itself is the card: Kakite finds its button, holds it, and it goes after the same five seconds as everything else. Nobody has to think about it, so no AI is asked. Where no rule is sure, this says so, and the sentence goes on to whoever can think.
import { knownIn } from '@kakite/core/apps/app'
import { gapsIn } from '@kakite/core/cards/card'
import { withoutCard } from '@kakite/core/asking/seeing'
import { isSameText, type HowItIs, type Presses } from '@kakite/core/deeds/pressing'
import { canSend, isNothingThere, rowOf, sendOf, type SendThere } from '@kakite/core/deeds/send-box'
import type { MyCard } from '@kakite/core/kept/kept'
import { newStore } from '@kakite/core/store'
import { device } from './device.ts'
import type { Engine } from './engine.ts'
import { thisDevice } from './jobs.ts'

/** They signed it, and that's read a second time. Without it they pressed, and that's sure. */
type Check = () => Promise<boolean>
export type ToSendThere = {
  /** What Kakite wrote there last. */ ours?: string | undefined
  check?: Check | undefined
}
/** `card`: it's found and held, and this is the card for it. `nothing`: they're in a box, and it's empty. `gap`: something in it is still open. Without any of them nothing was touched. */
type Found = { card: string } | 'nothing' | 'gap' | undefined

const LONGEST_TO = 200,
  LONGEST_BUTTON = 200,
  /** React takes a card away and puts it back in the same moment while it's being built. */ REALLY_GONE_MS = 1_000

export function newBox(engine: Engine) {
  /** The yes came with the sentence that made the card. Whoever shows it takes it from here. */
  const said = new Map<string, Check | 'pressed'>(),
    shown = new Set<string>(),
    /** The card for words that Kakite wrote into a box, as long as that window is the one in front of them. They read all of it there, so nothing else shows it. */
    lies = newStore<string | undefined>(undefined)
  engine.me.whenLeft(() => {
    said.clear()
    lies.set(undefined)
  })
  /** Somebody just looked how it stands there. */
  function looked({ id, here, stands }: MyCard, { is, isInFront }: HowItIs): boolean {
    const isThere = Boolean(here?.isSeen && isInFront) && stands === 'waiting' && is === 'ready'
    if (isThere) lies.set(id)
    else if (lies.now() === id) lies.set(undefined)
    return isThere
  }
  async function liesThere(card: MyCard): Promise<boolean> {
    const { presses } = device()
    return Boolean(presses && card.here?.isSeen) && looked(card, await presses!.how(card.here!.holds))
  }

  async function ready({ ours, check }: ToSendThere): Promise<Found> {
    const { presses } = device(),
      person = presses && (await engine.me.somebody())
    if (!presses || !person) return undefined
    const lying = engine.things.cardNow(lies.now() ?? '')
    if (lying && (await liesThere(lying))) {
      said.set(lying.id, check ?? 'pressed')
      return { card: lying.id }
    }
    const began = await presses.begin()
    if ('cannot' in began) return undefined
    const { run } = began
    let isLit = false
    try {
      const seen = await presses.look(run, false)
      if ('cannot' in seen) return undefined
      const { pieces, title } = seen.sees
      if (isNothingThere(pieces)) return 'nothing'
      const its = sendOf(pieces, title, ours)
      if (its && gapsIn({ words: its.words }).length) return 'gap'
      const held = its && (await hold(presses, run, its))
      if (!held) return undefined
      await presses.light(run, [its.button])
      const id = crypto.randomUUID(),
        /** What they typed there themselves is only between them and that app. */
        isOurs = ours !== undefined && isSameText(its.words, ours)
      await engine.things.toCards(person.id, {
        do: 'ready',
        id,
        device: await thisDevice(),
        holds: {
          id: held.id,
          app: (began.isBrowser && title && knownIn(title)) || began.app,
          button: held.button.slice(0, LONGEST_BUTTON),
          ...(held.to && { to: withoutCard(held.to).slice(0, LONGEST_TO) }),
          ...(isOurs && { words: ours }),
        },
      })
      said.set(id, check ?? 'pressed')
      isLit = true
      return { card: id }
    } catch {
      return undefined
    } finally {
      await presses.end(run, isLit)
    }
  }
  /** Nobody looks at it any more, and nothing went. So the box is only a box again. */
  function leave(id: string) {
    said.delete(id)
    const card = engine.things.cardNow(id)
    // One that came from a job of theirs goes on waiting, also when nobody looks at it.
    if (card?.stands !== 'waiting' || !card.here?.inBox) return
    void device().presses?.forget(card.here.holds)
    void engine.me
      .somebody()
      .then((person) => person && engine.things.toCards(person.id, { do: 'drop', id, attempt: card.attempt }))
      .catch(() => {})
  }
  return {
    ready,
    lies,
    looked,
    liesThere,
    back,
    leave,
    yesFor: (id: string) => said.get(id),
    /** It's on the screen. What comes back says that it isn't any more. */
    shows(id: string) {
      shown.add(id)
      return () => {
        shown.delete(id)
        setTimeout(() => !shown.has(id) && leave(id), REALLY_GONE_MS)
      }
    },
  }
}

/** They opened another chat meanwhile. Back to the one it's for, when there's exactly one of that name. */
async function back(name: string): Promise<boolean> {
  const { presses } = device()
  if (!presses) return false
  const began = await presses.begin()
  if ('cannot' in began) return false
  const { run } = began
  try {
    const seen = await presses.look(run, false),
      piece = 'cannot' in seen ? undefined : rowOf(seen.sees.pieces, name),
      whole = piece === undefined ? undefined : await presses.whole(run, { piece })
    // A button called "Dad" could do anything. A row in a list only opens something.
    if (piece === undefined || !whole?.isRow) return false
    return (await presses.act(run, { does: 'press', piece, name: whole.name })).is === 'did'
  } finally {
    await presses.end(run, false)
  }
}
async function hold(presses: Presses, run: string, { button: piece, names, words }: SendThere) {
  const whole = await presses.whole(run, { piece })
  if (!whole || !canSend(whole.name)) return undefined
  for (const to of [...names, undefined]) {
    const held = await presses.hold(run, {
      piece,
      name: whole.name,
      isKey: false,
      text: words,
      ...(to !== undefined && { to }),
    })
    // Something else would go out with it, or other words would.
    if (!held || held.hasMore || !held.stood.some((one) => one.goes && isSameText(one.words, words))) return undefined
    if (held.to || to === undefined) return { ...held, button: whole.name }
  }
  return undefined
}
