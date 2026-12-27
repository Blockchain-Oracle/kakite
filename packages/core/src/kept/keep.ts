// Follows one sentence from its first reading to its last change, and keeps it as it stands. Once it's used, what matters of it is remembered.
import { FEWEST_WORDS_KEPT, REMEMBERS_AFTER_MS } from '../constants/memory'
import { type Happened, remember } from '../memory/api'
import { type SentenceActor, type SentenceSnapshot, textOf, translationOf, untouchedOf } from '../signing/sentence'
import { stillOf } from './still'
import { hasTurn, type KeptTurn, keepTurn, removeTurn, updateTurn } from './store'

const SETTLES_MS = 400
const POINTS = 48

/** Few enough points to store by the hundred, enough to tell one sentence from another. */
function thinned(line: readonly number[]) {
  const many = Math.min(POINTS, line.length)
  return Array.from({ length: many }, (_, i) => {
    const from = Math.floor((i * line.length) / many)
    const to = Math.floor(((i + 1) * line.length) / many)
    return Math.round(Math.max(...line.slice(from, to)) * 99)
  })
}

/** An answer, an opened page, a shortcut and a line they had kept themselves have nothing more to tell. */
const SAYS_NOTHING_NEW = new Set(['find', 'open', 'run', 'remember'])
/** What came of it, once they've put it somewhere, copied it or had it done. */
function whatHappened(snapshot: SentenceSnapshot): Omit<Happened, 'from' | 'at'> | undefined {
  const { did, plan, more, front, into, edited } = snapshot.context
  if (did !== undefined) return [plan, ...more].every((one) => one && SAYS_NOTHING_NEW.has(one.kind)) ? undefined : { did, front }
  const said = textOf(snapshot)
  const proposed = untouchedOf(snapshot)
  if (snapshot.matches({ placing: 'open' }) || (!front && said.split(/\s+/).length < FEWEST_WORDS_KEPT)) return undefined
  return { said, proposed: edited !== undefined && proposed !== said ? proposed : undefined, front, where: into?.name }
}

type Remembering = { /** Switched on, and not switched off for this app. */ mayRemember: (apps: readonly (string | undefined)[]) => boolean; base?: string }

export function keepSentence(actor: SentenceActor, { mayRemember, base }: Remembering, lines?: number[][]) {
  const { read } = actor.getSnapshot().context
  const at = Date.now()
  const still = stillOf(read.clip)
  let saved = ''
  let told = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  let later: ReturnType<typeof setTimeout> | undefined

  const save = async () => {
    clearTimeout(timer)
    timer = undefined
    const snapshot = actor.getSnapshot()
    const text = textOf(snapshot)
    const other = snapshot.matches({ checking: 'differs' }) ? snapshot.context.second?.text : undefined
    const { did, into } = snapshot.context
    const inTheirs = translationOf(snapshot)
    const written = inTheirs === undefined ? undefined : { to: snapshot.context.to, text: inTheirs }
    const now = JSON.stringify([text, other, did, into, inTheirs])
    if (now === saved || !text.trim()) return
    const store = saved ? updateTurn : keepTurn
    saved = now
    const turn: KeptTurn = { id: read.id, at, text, written, other, did, into, mirrored: read.mirrored, clip: read.clip, still: await still, lines: lines?.map(thinned) }
    // Storage can be full, or off in a private window. Signing goes on without it.
    await store(turn).catch(() => {})
  }
  const tell = async () => {
    clearTimeout(later)
    later = undefined
    const happened = whatHappened(actor.getSnapshot())
    const now = JSON.stringify([happened?.said, happened?.did])
    if (!happened || now === told || !mayRemember([happened.front?.app, happened.front?.site, happened.where])) return
    told = now
    await remember({ ...happened, from: read.id, at, base })
    // Deleted while it was being worked out, so this goes as well.
    if (!(await hasTurn(read.id))) await removeTurn(read.id)
  }
  // It's remembered as a sentence already, so nobody hears of it when this can't be done.
  const tellQuietly = () => void tell().catch(() => {})

  const follow = () => {
    timer ??= setTimeout(() => void save(), SETTLES_MS)
    if (whatHappened(actor.getSnapshot())) {
      later ??= setTimeout(tellQuietly, REMEMBERS_AFTER_MS)
    } else {
      // Taken out again, so it never happened.
      clearTimeout(later)
      later = undefined
    }
  }
  follow()
  actor.subscribe({ next: follow, complete: () => void save().then(tellQuietly) })
}
