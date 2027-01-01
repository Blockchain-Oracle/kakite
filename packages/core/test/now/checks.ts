// What must always hold, written a second time from the plan and not from `first.ts`. It gives back what's broken.
import { LIMIT } from '../../src/now/offers.ts'
import { first, isSame, TIMES, type Turns } from '../../src/now/first.ts'
import type { Now } from '../../src/now/now.ts'
import {
  fromFacts,
  hearers,
  ringId,
  rings,
  type ForCard,
  type ForSigner,
  type ForVoice,
  type Want,
} from '../../src/now/wants.ts'
import { SLOTS } from './holder.ts'
import type { History } from '../../src/now/offers.ts'

const RANK = {
  card: ['pressed', 'rings', 'due', 'goes on', 'yes', 'finished', 'question', 'offer'],
  signer: ['asked', 'people', 'near', 'sound', 'answer'],
}
const isUrgent = ({ why }: ForCard) => why === 'rings' || why === 'due'
export function broken(
  before: Turns,
  now: Now,
  wants: readonly Want[],
  turns: Turns,
  over: readonly string[],
  offers: History,
): string[] {
  const bad: string[] = [],
    all: Want[] = [...wants, ...fromFacts(now).wants].filter(({ id }) => !over.includes(id)),
    find = (id?: string) => all.find((one) => one.id === id),
    must = (is: unknown, what: string) => is || bad.push(what),
    up = now.hands === 'up',
    rested = !up && (now.lastUp === undefined || now.at >= now.lastUp + TIMES.handsRest || now.lastUp > now.at),
    isNewIn = (slot: 'camera' | 'microphone' | 'signer' | 'voice' | 'card') =>
      turns[slot] && turns[slot].id !== before[slot]?.id

  /** Kakite signs to them what they've asked for, so what isn't urgent waits. */
  const isWatching = all.some(
    (one) =>
      one.needs === 'signer' &&
      one.why === 'asked' &&
      ![...turns.gone, ...turns.words].includes(one.id) &&
      (one.quiet === undefined || now.at < one.quiet + TIMES.pause),
  )
  must(turns.lookAgainAt === undefined || turns.lookAgainAt > now.at, 'it looks again at once, for ever')
  for (const slot of SLOTS)
    if (turns[slot]) {
      must(find(turns[slot].id), `${slot} is held by nobody`)
      must(![...turns.waits, ...turns.words, ...turns.gone].includes(turns[slot].id), `${slot} is held and not held`)
    }
  for (const { id } of all)
    must(
      [...SLOTS.map((slot) => turns[slot]?.id), ...turns.waits, ...turns.words, ...turns.gone].filter(
        (one) => one === id,
      ).length === 1,
      `${id} isn't in exactly one place`,
    )
  // A press is over when the camera had to close, or it would open by itself afterwards.
  if (!now.awake || now.password === true)
    for (const one of all)
      if (one.needs === 'camera' && one.why !== 'to be seen')
        must(turns.gone.includes(one.id), '38: a press outlives a password or the lock')
  // Asleep or locked: nothing at all.
  if (!now.awake)
    return (
      must(
        SLOTS.every((slot) => !turns[slot]),
        'something is there while asleep',
      ),
      bad
    )

  // 38, 39: only a press, 40 seconds, and never in a password.
  const camera = find(turns.camera?.id)
  if (camera) {
    must(camera.needs === 'camera' && camera.why !== 'to be seen', '38: the camera without a press')
    must(now.password === false, 'the camera with a password')
    must(
      up || now.signing || now.at < Math.max(camera.since, now.lastUp ?? 0) + TIMES.camera || camera.since > now.at,
      '39: the camera after 40 s',
    )
  }
  // 37: only a press opens the microphone, and nothing but them, the lock or a newer talk stops it.
  const listens = all.filter((one) => one.needs === 'microphone'),
    ear = listens.find(({ id }) => id === turns.microphone?.id)
  must(!listens.length || ear, '37: it should listen, and doesn’t')
  must(ear?.why !== 'home' || listens.every(({ why }) => why === 'home'), 'a knock goes before a talk')
  if (up && before.camera && turns.camera?.id !== before.camera.id)
    must(now.password !== false || !find(before.camera.id), '78: who gets the words changed while hands are up')
  if (up && before.card && turns.card?.id !== before.card.id) {
    const card = find(turns.card?.id) as ForCard | undefined
    must(
      !find(before.card.id) || now.shared === true || card?.why === 'pressed',
      'the card was swapped while hands are up',
    )
  }
  // Nothing new while hands are up, except what was just asked for.
  if (up && isNewIn('card')) must((find(turns.card!.id) as ForCard).why === 'pressed', 'a new card while hands are up')
  if (up && isNewIn('signer'))
    must((find(turns.signer!.id) as { why: string }).why === 'asked', 'a new signer while hands are up')
  // A sentence is never cut off, or the next one waits for ever.
  if (
    now.signing &&
    before.signer &&
    now.signing.of === before.signer.id &&
    turns.signer?.id !== before.signer.id &&
    now.at < now.signing.since + TIMES.sentence &&
    now.signing.since <= now.at
  ) {
    const was = find(before.signer.id)
    must(
      !was ||
        !now.online ||
        (now.talk && was.needs === 'signer' && was.why === 'answer') ||
        (was.needs === 'signer' && was.quiet !== undefined),
      'a sentence was cut off',
    )
  }
  // The voice: your own words, to who they're for, and nobody else.
  const who = hearers(now),
    mayBeSaid = (one: ForVoice) =>
      now.online && who !== 'unknown' && who.length > 0 && who.every((id) => one.to.includes(id))
  if (turns.voice) must(mayBeSaid(find(turns.voice.id) as ForVoice), 'somebody else hears it')
  // 62 to 64: offers.
  if (isNewIn('card')) {
    const card = find(turns.card!.id) as ForCard
    if (card.why === 'offer') {
      must(now.shared === false && now.focus !== true, 'an offer, and nobody knows who watches')
      must(!now.talk && !now.typing && !turns.signer, 'an offer in the way')
      must(offers.shown < LIMIT.perDay, '64: a fourth offer')
    }
    if (now.shared !== false && !(now.shared === 'unknown' && card.asked))
      must(['pressed', 'rings', 'due', 'goes on'].includes(card.why), 'a card pops up on a shared screen')
  }
  // From the top: nobody further up stands there and waits.
  const ready = (one: ForCard): boolean =>
    one.why === 'pressed' ||
    (rested &&
      (['rings', 'due', 'goes on'].includes(one.why) ||
        (!isWatching &&
          (now.shared === false || (now.shared === 'unknown' && Boolean(one.asked))) &&
          one.why !== 'offer' &&
          (one.why !== 'question' || !now.talk))))
  const cards = all.filter((one): one is ForCard => one.needs === 'card' && !turns.gone.includes(one.id) && ready(one)),
    held = find(turns.card?.id) as ForCard | undefined
  if (cards.length) must(held, `stuck: ${cards[0]!.id} may come and doesn't`)
  // What they were reading waits under a call, or under a time that's come after it. What they press then goes over that.
  const isUnder = (one: ForCard) =>
    one.why === 'pressed' &&
    cards.some((its) => isUrgent(its) && (its.since - one.since || (its.id < one.id ? -1 : 1)) > 0)
  if (held && isNewIn('card'))
    must(
      cards.every((one) => RANK.card.indexOf(one.why) >= RANK.card.indexOf(held.why) || isUnder(one)),
      'the wrong card',
    )
  const waiting = cards.find((one) => isUrgent(one))
  if (held && waiting)
    must(isUrgent(held) || (held.why === 'pressed' && !isUnder(held)), 'an alarm waits behind a card')
  const signers = all.filter(
    (one): one is ForSigner =>
      one.needs === 'signer' &&
      one.quiet === undefined &&
      (now.online || one.film === true) &&
      !(now.talk && one.why === 'answer'),
  )
  if (rested && signers.length) must(turns.signer, `stuck: ${signers[0]!.id} could be signed`)
  if (rested && isNewIn('signer') && signers.length)
    must(
      signers.every(
        (one) => RANK.signer.indexOf(one.why) >= RANK.signer.indexOf((find(turns.signer!.id) as ForSigner).why),
      ),
      'the wrong signer',
    )
  const voices = all.filter(
    (one): one is ForVoice => one.needs === 'voice' && mayBeSaid(one) && !turns.words.includes(one.id),
  )
  if (voices.length) must(turns.voice, `stuck: ${voices[0]!.id} could be said`)
  if (isNewIn('voice'))
    must(
      voices.every((one) => one.since >= find(turns.voice!.id)!.since),
      'the wrong order of sentences',
    )
  if (now.sounds !== 'unknown')
    for (const one of now.sounds)
      if (rings(one))
        must(
          [turns.card?.id, turns.small?.id].includes(ringId(one)) ||
            over.includes(ringId(one)) ||
            turns.small ||
            held?.why === 'rings' ||
            held?.why === 'pressed',
          'somebody rings and nobody sees it',
        )

  // Whoever hangs doesn't keep it: the next one further up gets it after 20 s.
  const has = find(turns.signer?.id) as ForSigner | undefined
  if (
    has &&
    rested &&
    now.signing?.of === has.id &&
    now.at >= now.signing.since + TIMES.sentence &&
    now.at >= turns.signer!.from + TIMES.least
  )
    must(
      signers.every((one) => RANK.signer.indexOf(one.why) >= RANK.signer.indexOf(has.why)),
      'stuck: the signer hangs',
    )
  for (const slot of SLOTS)
    if (turns[slot] && turns[slot].id === before[slot]?.id)
      must(turns[slot].from === before[slot].from, 'it forgets since when')
  // Nothing blinks: what came up a moment ago doesn't go again, unless you pressed something, it was taken back, or it may not be there any more.
  for (const slot of ['signer', 'card'] as const) {
    const was = before[slot],
      old = find(was?.id),
      next = find(turns[slot]?.id)
    if (
      !was ||
      !old ||
      !('why' in old) ||
      turns[slot]?.id === was.id ||
      now.at - was.from >= 2_000 ||
      was.from > now.at
    )
      continue
    if (
      [...turns.gone, ...turns.words].includes(was.id) ||
      (next && 'why' in next && ['asked', 'pressed', 'rings', 'due'].includes(next.why))
    )
      continue
    if (
      slot === 'signer' &&
      ((old as ForSigner).quiet !== undefined || !now.online || (now.talk && old.why === 'answer'))
    )
      continue
    // A video waits while they sign.
    if (slot === 'signer' && old.why === 'sound' && !rested) continue
    if (slot === 'card' && now.shared === true) continue
    must(false, `${slot}: ${old.why} blinked, then came ${next && 'why' in next ? next.why : 'nothing'}`)
  }
  // Asked twice, it says the same twice.
  const twice = first(now, wants, { turns, over: [...over, ...turns.gone, ...turns.words], offers })
  must(
    (twice.lookAgainAt ?? Infinity) >= (turns.lookAgainAt ?? Infinity),
    'it forgot to say when it wants to look again',
  )
  must(
    isSame({ ...twice, words: [], gone: [], lookAgainAt: 0 }, { ...turns, words: [], gone: [], lookAgainAt: 0 }),
    'asked twice, it changes its mind',
  )
  return bad
}
