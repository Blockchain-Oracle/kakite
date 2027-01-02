// The Mac's main program, pretended. It answers what the pages ask, and says what a moment needs.
import type { Asked, Kakite, Told } from '../../../contract.ts'

/** What this pretend computer is called, for whatever is pressed on it. */
export const THIS_MAC = 'this-mac'
export const TOP = { width: 185, height: 32 }
const KEY = { code: 49, with: 2048, says: ['⌥', 'Space'] }
/** A sentence, said in another app. */
const SAYS_S = 2.4
const nothing = { apps: [], alternatives: [], ways: { away: [] } }

declare global {
  interface Window {
    signsBehind?: Asked['signs']
  }
}
/** Heard by the pretend app behind the notch. */
export type AskedOfMac = { name: string; with_: unknown[]; answer: unknown }
const ok = () => {}
/** Only told, and nobody waits for an answer. */
const TOLD: Partial<Asked> = {
  now: ok,
  busy: ok,
  beside: ok,
  ring: ok,
  question: ok,
  suggestions: ok,
  waitForClick: ok,
  windowCamera: ok,
  offerVisible: ok,
  stopAsking: ok,
  hearCall: ok,
  hearHome: ok,
  stopHearing: ok,
  stopHearingPage: ok,
  stopHearingHome: ok,
  stopPlay: ok,
  stopSaying: ok,
  hearPage: ok,
  typing: ok,
  openMicSwitch: ok,
  wipe: ok,
  mark: () => true,
  // Where a line stands, only the app behind the notch knows.
  signs: (what, part) => window.parent.signsBehind?.(what, part) ?? null,
  touch: ok,
  fromLine: ok,
  passwordLeft: () => false,
}
/** What a Mac says where everything is allowed and nothing is going on. */
const USUAL: Partial<Asked> = {
  openFile: () => 'opened',
  looksOfFile: () => null,
  ...TOLD,
  facts: () => ({ awake: true, shared: false, sounds: [], there: true }),
  audience: () => ({ sharing: false, quiet: false }),
  callWays: () => ({ away: [] }),
  playWays: () => ({ away: [] }),
  playingNow: () => nothing,
  here: () => ({ cursor: 'box', app: 'Notes', target: 'a box' }),
  restAt: () => TOP,
  calling: () => TOP,
  stand: () => TOP,
  aside: () => TOP,
  besideCall: () => 'moves',
  makesRoom: ok,
  isMuted: () => false,
  unmutes: () => true,
  besidePlay: () => null,
  connection: () => 'ready',
  put: () => 'in',
  receipt: () => ({ joined: false, lifetimeMs: 600_000 }),
  copy: ok,
  otherBox: () => true,
  reviseInsertion: () => 'removed',
  types: () => true,
  key: () => KEY,
  freeKeys: () => [],
  sees: () => ({ when: 'ask', apps: [], allowed: [] }),
  knownHere: () => [],
  microphone: () => ({ is: 'out', using: 'MacBook Pro Microphone' }),
  itsName: () => THIS_MAC,
  letMe: () => ({ list: 'Device Control and Data Access', how: 'drag' }),
  newKakite: () => null,
  whatsNew: () => null,
  takePass: () => null,
  takeApp: () => null,
  iconOf: () => '',
  useMicrophone: () => true,
  doHere: (does) => ({
    did: { said: does === 'apps' ? JSON.stringify({ installed: ['WhatsApp', 'Slack', 'Notes'] }) : '' },
  }),
  keepPlace: ok,
}

export function pretendMac(own: Partial<Asked>, missing: string[]) {
  const answers: Partial<Asked> = { ...USUAL, ...own },
    heard = new Map<string, Set<(what: never) => void>>(),
    /** Said before anybody listened. The page may still be coming up. */ early = new Map<string, unknown>()
  const mac: Kakite = {
    ask: async (name, ...with_) => {
      const answer = answers[name] as ((...all: unknown[]) => never) | undefined
      if (!answer) missing.push(name)
      const said = await answer?.(...with_)
      window.parent.dispatchEvent(
        new CustomEvent<AskedOfMac>('asked-of-mac', { detail: { name, with_, answer: said } }),
      )
      return said as never
    },
    hear(name, hears) {
      const all = heard.get(name) ?? new Set()
      heard.set(name, all.add(hears as (what: never) => void))
      if (early.has(name)) {
        const what = early.get(name)
        early.delete(name)
        setTimeout(() => hears(what as never))
      }
      return () => void all.delete(hears as (what: never) => void)
    },
    drag() {},
  }
  window.mac = mac
  const tell = <Name extends keyof Told>(name: Name, what: Told[Name]) => {
    const all = heard.get(name)
    if (!all?.size) early.set(name, what)
    else for (const hears of all) hears(what as never)
  }
  // Nothing is played. It takes as long as it would.
  answers.say = ({ id }) => {
    tell('voiced', { id, is: 'begins', seconds: SAYS_S })
    setTimeout(() => tell('voiced', { id, is: 'said', seconds: SAYS_S }), SAYS_S * 1_000)
  }
  return tell
}
