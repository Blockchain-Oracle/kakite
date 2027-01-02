// Who goes first. Everything goes in, one answer comes out, and nothing is kept here.
import type { Id, Known, Now } from './now.ts'
import { LIMIT, mayStill, type History } from './offers.ts'
import {
  fromFacts,
  hasCall,
  hearers,
  type ForCamera,
  type ForCard,
  type ForMicrophone,
  type ForSigner,
  type ForVoice,
  type Want,
} from './wants.ts'

/** Since when it has it. */
export type Turn = { id: Id; from: number }
export type Slots = {
  /** Who gets your words. */ camera?: Turn | undefined
  /** The talk that shows your picture. It's the same camera. */ seen?: Turn | undefined
  microphone?: Turn | undefined
  signer?: Turn | undefined
  voice?: Turn | undefined
  card?: Turn | undefined
  /** Somebody rings while your hands are up. */ small?: Turn | undefined
}
export type Turns = Slots & {
  waits: Id[]
  /** It comes as words. */ words: Id[]
  /** It's over, and doesn't come back by itself. */ gone: Id[]
  lookAgainAt?: number | undefined
}
export type Before = { turns: Turns; /** What has been `words` or `gone` once. */ over: readonly Id[]; offers: History }

export const NO_TURNS: Turns = { waits: [], words: [], gone: [] }
/** None of these was tried with people yet, except the 40 seconds, which Abu said. */
export const TIMES = {
  camera: 40_000,
  /** Between two sentences the hands come down too. */ handsRest: 1_500,
  /** A pause between two sentences, and the signer stays with them. */ pause: 2_000,
  /** Whoever has just got the signer or the card keeps it for so long. */ least: 2_000,
  /** No sentence takes longer. Something hangs. */ sentence: 20_000,
}
/** How long a card stands there by itself. Not from under their mouse, and not while their hands are up. */
const STAYS: Partial<Record<ForCard['why'], number>> = { offer: LIMIT.hintMs, finished: 8_000, question: 20_000 }
const SIGNER = ['asked', 'people', 'near', 'sound', 'answer'] as const
const CARD = ['pressed', 'rings', 'due', 'goes on', 'yes', 'finished', 'question', 'offer'] as const
/** These come over a card that's there already. The others only come after it. */
const PUSHES = new Set<ForCard['why']>(['pressed', 'rings', 'due']),
  /** And these make room for everybody. */ GIVES_WAY = new Set<ForCard['why']>(['question', 'offer'])

const rank = ({ why }: ForCard) => CARD.indexOf(why),
  staysOnShared = ({ why }: ForCard) => PUSHES.has(why) || why === 'goes on'

/** Only a plain no is a no. */
const isNo = (fact: Known<boolean>) => fact === false
const byAge = (a: Want, b: Want) => a.since - b.since || (a.id < b.id ? -1 : 1)

export function first(now: Now, wants: readonly Want[], before: Before): Turns {
  const { turns: had, over } = before,
    facts = fromFacts(now),
    all = [...wants, ...facts.wants].filter(({ id }) => !over.includes(id)).toSorted(byAge),
    of = <Need extends Want['needs']>(needs: Need) =>
      all.filter((one): one is Extract<Want, { needs: Need }> => one.needs === needs)
  const words = new Set<Id>(),
    gone = new Set<Id>(),
    again = [...facts.later]
  /** So many milliseconds after that. If it isn't so late yet, it's looked at again then. */
  const isPast = (since: number, ms: number) => {
    // It began later than now: somebody set the clock back. Then it's safer to say it's over.
    if (since > now.at || now.at >= since + ms) return true
    again.push(since + ms)
    return false
  }
  const answer = (its: Slots): Turns => {
    const have = new Set(Object.values(its).map((one) => one?.id))
    return {
      ...its,
      waits: all.map(({ id }) => id).filter((id) => !have.has(id) && !words.has(id) && !gone.has(id)),
      words: [...words],
      gone: [...gone],
      ...(again.length && { lookAgainAt: Math.min(...again) }),
    }
  }
  const turn = (slot: keyof Slots, one: Want | undefined): Turn | undefined =>
    one && (had[slot]?.id === one.id ? had[slot] : { id: one.id, from: now.at })

  /* Asleep or locked: nothing. A press doesn't outlive it, or the camera opens by itself afterwards. */
  if (!now.awake) {
    for (const one of of('camera')) gone.add(one.id)
    for (const one of of('microphone')) if (one.why === 'talk') gone.add(one.id)
    for (const one of of('voice')) words.add(one.id)
    for (const one of of('card')) if (one.why === 'offer') gone.add(one.id)
    again.length = 0
    return answer({})
  }

  const isUp = now.hands === 'up',
    /** Between two sentences isn't down. */ isFree =
      !isUp && (now.lastUp === undefined || isPast(now.lastUp, TIMES.handsRest))
  /** Not dropped, and not come as words. */
  const isOn = ({ id }: Want) => !words.has(id) && !gone.has(id)
  const signs = signer(),
    signers = of('signer').filter(isOn),
    /** Kakite signs to them what they've asked for, or is about to. What isn't urgent waits. */ isWatching =
      signers.some(({ why, quiet }) => why === 'asked' && (quiet === undefined || !isPast(quiet, TIMES.pause)))
  return answer({
    ...camera(),
    microphone: turn('microphone', microphone()),
    signer: turn('signer', signs),
    voice: turn('voice', voice()),
    ...cards(),
  })

  /** Your newest press. The one before it is over, and so is one without hands for 40 seconds. Only a question for Kakite gives the camera back. */
  function camera(): Slots {
    const isAlive = (one: ForCamera) => {
      if (one.why === 'to be seen') return now.talk !== undefined
      // Whoever watches the signer has their hands down.
      const isAtIt = isUp || now.signing !== undefined
      return now.password !== true && (isAtIt || !isPast(Math.max(one.since, now.lastUp ?? 0), TIMES.camera))
    }
    const its = of('camera').filter((one) => isAlive(one) || void gone.add(one.id)),
      newest = (why: ForCamera['why']) => its.findLast((one) => one.why === why),
      toSign = newest('to sign'),
      asks = newest('to ask'),
      seen = newest('to be seen'),
      top = asks && toSign ? (byAge(asks, toSign) > 0 ? asks : toSign) : (asks ?? toSign),
      has = its.find(({ id }) => id === had.camera?.id)
    // Nobody knows if it's a password. Then it waits, and isn't over.
    if (now.password !== false) return { camera: undefined, seen: turn('seen', seen) }
    // Whoever gets your words never changes in the middle of a sentence.
    if (has && isUp) return { camera: turn('camera', has), seen: turn('seen', seen) }
    for (const one of its) if (one !== top && one !== seen && (one !== toSign || top !== asks)) gone.add(one.id)
    return { camera: turn('camera', top), seen: turn('seen', seen) }
  }

  /** The newest talk. Listening for a knock goes on after it. */
  function microphone(): ForMicrophone | undefined {
    const its = of('microphone'),
      top = its.findLast(({ why }) => why === 'talk') ?? its.at(-1)
    for (const one of its) if (one !== top && one.why === 'talk') gone.add(one.id)
    return top
  }

  function signer(): ForSigner | undefined {
    const can: ForSigner[] = []
    for (const one of of('signer')) {
      const isLive = one.why === 'people' || one.why === 'near' || one.why === 'sound'
      // Kakite's own answer never comes between people.
      if (now.talk && one.why === 'answer') words.add(one.id)
      // Without a line nobody can sign. What goes on waits for the line, and its words stand there anyway.
      else if (!now.online && !one.film) {
        if (!isLive) words.add(one.id)
      }
      // Nobody looks at a video while they sign. It goes on afterwards.
      else if (one.why === 'sound' && !isFree && !isMid(one.id)) continue
      else if (one.quiet === undefined || !isPast(one.quiet, TIMES.pause)) can.push(one)
    }
    const top = can.toSorted((a, b) => SIGNER.indexOf(a.why) - SIGNER.indexOf(b.why) || byAge(a, b))[0],
      has = can.find(({ id }) => id === had.signer?.id)
    // Nothing new while your hands are up, except what you've just asked for.
    const next = top && (isFree || top.why === 'asked') ? top : has
    const stays =
      has && next !== has && (isMid(has.id) || (next?.why !== 'asked' && !isPast(had.signer!.from, TIMES.least)))
    const its = stays ? has : next
    for (const one of can)
      if (one !== its && one.otherwise !== 'wait') (one.otherwise === 'words' ? words : gone).add(one.id)
    return its
  }
  /** In the middle of a sentence of its own. */
  function isMid(id: Id) {
    return (
      now.signing !== undefined &&
      now.signing.of === id &&
      had.signer?.id === id &&
      !isPast(now.signing.since, TIMES.sentence)
    )
  }

  /** Only your own words, one after the other, and only if whoever hears them is who they're for. */
  function voice(): ForVoice | undefined {
    const who = hearers(now),
      can: ForVoice[] = []
    for (const one of of('voice'))
      if (now.online && who !== 'unknown' && who.length > 0 && who.every((id) => one.to.includes(id))) can.push(one)
      // Never by itself later: then it stands there with "Say it now".
      else words.add(one.id)
    const has = can.find(({ id }) => id === had.voice?.id)
    if (has && now.speaking?.of === has.id && isPast(now.speaking.since, TIMES.sentence)) {
      words.add(has.id)
      return can.find((one) => one !== has)
    }
    return has ?? can[0]
  }

  function cards(): Slots {
    const its = of('card'),
      shown = had.card?.id
    const isOver = ({ id, why }: ForCard) => {
      const ms = STAYS[why]
      if (id !== shown || ms === undefined || isUp || now.pointed) return false
      // Their camera sees them, so they can sign the answer. It goes when the camera goes.
      if (why === 'offer' && now.hands !== 'away') return false
      // Their hands or the mouse from later than now: the clock was set back, so that says nothing.
      const [up = 0, pointed = 0] = [now.lastUp, now.lastPointed].map((then) => (then && then <= now.at ? then : 0))
      return isPast(Math.max(had.card!.from, up, pointed), ms)
    }
    /** These say if it may come. What's there already stays, or it would blink. */
    const mayCome = (one: ForCard) => {
      if (one.why === 'pressed') return true
      if (!isFree) return false
      if (one.why === 'rings' || one.why === 'due' || one.why === 'goes on') return true
      if (!isNo(now.shared) && !(one.asked && now.shared === 'unknown')) return false
      if (isWatching) return false
      if (one.why === 'question') return !now.talk
      if (one.why === 'offer') return isGoodMoment(one)
      return true
    }
    for (const one of its) if (isOver(one)) gone.add(one.id)
    const here = its.filter(({ id }) => !gone.has(id)),
      has = here.find((one) => one.id === shown && (now.shared !== true || staysOnShared(one))),
      // Of two they've pressed, it's the newer one.
      byRank = (a: ForCard, b: ForCard) => rank(a) - rank(b) || (a.why === 'pressed' ? -1 : 1) * byAge(a, b)
    const can = here.filter((one) => one === has || mayCome(one)).toSorted(byRank),
      urgent = can.filter(({ why }) => why === 'rings' || why === 'due'),
      pressed = can.find(({ why }) => why === 'pressed'),
      /** What they were reading when it rang waits under it, and is there again afterwards. */
      pushes = pressed && urgent.every((one) => byAge(one, pressed) < 0) ? pressed : (urgent[0] ?? pressed),
      next = can.find((one) => one !== has)
    const makesRoom =
      has && next && rank(next) < rank(has) && GIVES_WAY.has(has.why) && isPast(had.card!.from, TIMES.least)
    const card = pushes ?? (makesRoom ? next : (has ?? next))
    // An offer that isn't shown now is too late.
    for (const one of here)
      if (one.why === 'offer' && one !== card && (one.id === shown || isPast(one.since, LIMIT.hintMs))) gone.add(one.id)
    // A card that's only just coming also has to go some time.
    if (card && card !== has && STAYS[card.why] !== undefined) isPast(now.at, STAYS[card.why]!)
    const ringing = here.find((one) => one.why === 'rings' && one !== card)
    return { card: turn('card', card), small: turn('small', isFree ? undefined : ringing) }
  }

  function isGoodMoment({ offer }: ForCard) {
    return (
      offer !== undefined &&
      // A Mac only says it with one more permission, and we don't ask for that. So not knowing may pass here, and nowhere else.
      now.focus !== true &&
      now.there === true &&
      !now.talk &&
      !hasCall(now) &&
      !now.typing &&
      !signers.length &&
      of('card').every((one) => one.why === 'offer' || !isOn(one)) &&
      mayStill(before.offers, offer)
    )
  }
}

/** Only a difference is carried out. */
export const isSame = (a: Turns, b: Turns) => JSON.stringify(a) === JSON.stringify(b)
