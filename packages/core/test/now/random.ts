// Facts and wants in any order, also ones that can't happen. The same number gives the same sequence.
import { HINTS } from '../../src/now/offers.ts'
import type { Due, Facts, Sound } from '../../src/now/now.ts'
import type { Want } from '../../src/now/wants.ts'
import { broken } from './checks.ts'
import { makeHolder, type Holder } from './holder.ts'

export function dice(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
  return {
    next,
    one: <T>(of: readonly T[]): T => of[Math.floor(next() * of.length)]!,
    is: (part: number) => next() < part,
  }
}
const APPS = ['zoom', 'whatsapp', 'browser', 'dictation', 'music']
const freeze = <T>(it: T): T => {
  if (it && typeof it === 'object' && !Object.isFrozen(it)) Object.values(Object.freeze(it)).forEach(freeze)
  return it
}

export function randomPlay(
  seed: number,
  steps = 60,
  watch?: (...it: Parameters<Holder['looks'][number]>) => void,
): { it: Holder; bad: string[]; news: number } {
  const { next, one, is } = dice(seed),
    it = makeHolder(0, false),
    bad: string[] = []
  let at = 0,
    many = 0
  const yes = () => one([true, false, 'unknown'] as const),
    ids = (): string[] => it.wants.map(({ id }) => id),
    id = (what: string) => `${what}-${++many}`
  it.looks.push((before, now, wants, turns, over) => {
    freeze([before, now, wants])
    watch?.(before, now, wants, turns, over)
    for (const what of broken(before, now, wants, turns, over, it.offers)) bad.push(`seed ${seed}, ${now.at}: ${what}`)
  })
  const sound = (app: string): Sound => ({
    app,
    ...(is(0.7) && { plays: at }),
    ...(is(0.4) && { hears: at }),
    ...(is(0.2) && { hearsUs: true }),
    ...(is(0.2) && { connected: true }),
    ...(app === 'music' && { music: true }),
    ...(is(0.1) && { left: true }),
    ...(app === 'zoom' && is(0.5) && { call: { name: 'Zoom', since: at } }),
    ...(is(0.15) && { shows: { since: at, buttons: ['Accept', 'Decline'] } }),
  })
  const facts: (() => Partial<Facts>)[] = [
    () => ({ hands: one(['up', 'down', 'up', 'down', 'away']) }),
    () => ({ hands: one(['up', 'down']) }),
    () => ({ typing: is(0.5) }),
    () => ({ pointed: is(0.3) }),
    () => ({ sounds: is(0.1) ? 'unknown' : APPS.filter(() => is(0.4)).map(sound) }),
    () => ({ password: one([false, false, true, 'unknown']) }),
    () => ({ awake: is(0.7) }),
    () => ({ shared: yes() }),
    () => ({ focus: yes() }),
    () => ({ there: yes() }),
    () => ({ online: is(0.7) }),
    () => ({
      talk: is(0.4) ? undefined : { id: id('talk'), with: one(['here', 'app', 'link', 'phone']), app: one(APPS) },
    }),
    () => ({ signing: is(0.5) ? undefined : { of: it.turns.signer?.id ?? 'nobody', since: at } }),
    () => ({ speaking: is(0.5) ? undefined : { of: it.turns.voice?.id ?? 'nobody', since: at } }),
    () => ({ due: is(0.4) ? [] : [{ id: id('due'), at: at + next() * 20_000, is: 'timer' } satisfies Due] }),
  ]
  const window = () => one(['engine', 'notch', 'window', 'page'] as const)
  const wants: (() => Want)[] = [
    () => ({
      id: id('cam'),
      window: window(),
      since: at,
      needs: 'camera',
      why: one(['to sign', 'to sign', 'to ask', 'to be seen']),
    }),
    () => ({
      id: id('sign'),
      window: window(),
      since: at,
      needs: 'signer',
      why: one(['asked', 'people', 'near', 'sound', 'answer']),
      otherwise: one(['wait', 'wait', 'words', 'drop']),
      film: is(0.1),
    }),
    () => ({
      id: id('say'),
      window: window(),
      since: at,
      needs: 'voice',
      from: 'hands',
      to: is(0.7) && it.now.talk ? [it.now.talk.id, it.now.talk.app ?? ''] : [one(APPS)],
    }),
    () => ({
      id: id('card'),
      window: window(),
      since: at,
      needs: 'card',
      why: one(['pressed', 'finished', 'yes', 'rings', 'goes on']),
      asked: is(0.3),
    }),
    () => ({ id: id('ear'), window: window(), since: at, needs: 'microphone', why: one(['talk', 'home']) }),
    () => ({
      id: id('offer'),
      window: 'engine',
      since: at,
      needs: 'card',
      why: 'offer',
      offer: { kind: one([...HINTS]), app: one(APPS) },
    }),
  ]
  for (let i = 0; i < steps; ++i) {
    // Mostly close together, sometimes a long while. And now and then the clock is set back.
    at = is(0.01)
      ? Math.max(0, at - 30_000)
      : at + Math.floor(is(0.8) ? next() * 1_200 : is(0.8) ? next() * 6_000 : next() * 60_000)
    const what = next()
    if (what < 0.5) it.news(at, one(facts)(), 'random', is(0.05) ? at - 500 : at)
    else if (what < 0.8) it.want(at, one(wants)())
    else if (what < 0.95 && ids().length) it.done(at, one([...ids(), it.turns.card?.id ?? 'nobody']))
    else if (what < 0.97) it.closes(at, window())
    else if (ids().length)
      it.change(
        at,
        one(
          it.wants
            .filter(({ needs }) => needs === 'signer')
            .map(({ id: its }) => its)
            .concat('-'),
        ),
        { quiet: is(0.5) ? at : undefined } as Partial<Want>,
      )
  }
  // Then everything is calm. Whatever still wants something has to get it, one after the other.
  it.news((at += 100), {
    awake: true,
    hands: 'down',
    pointed: false,
    typing: false,
    password: false,
    shared: false,
    focus: false,
    there: true,
    online: true,
    talk: undefined,
    signing: undefined,
    speaking: undefined,
    sounds: [],
    due: [],
  })
  for (let i = 0; i < 400; ++i) {
    it.until((at += 60_000))
    const has = [it.turns.card, it.turns.signer, it.turns.voice, it.turns.camera, it.turns.microphone].find(Boolean)
    if (!has) break
    it.done(at, has.id)
  }
  // With nothing to sign it can wait as long as it likes.
  const left = it.wants.filter(
    (its) => !it.over.includes(its.id) && !(its.needs === 'signer' && its.quiet !== undefined),
  )
  if (left.length) bad.push(`seed ${seed}: left over ${JSON.stringify(left.slice(0, 2))}, ${JSON.stringify(it.turns)}`)
  return { it, bad, news: it.count.news }
}
