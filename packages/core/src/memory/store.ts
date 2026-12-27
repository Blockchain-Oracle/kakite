// What it remembers, on this device: the lines it kept, and what's already here from everything they signed and every call.
import { keptCalls, type KeptCall } from '../calls/store'
import { LONGEST_LINE, MOST_LINES_KEPT } from '../constants/memory'
import { answerOf, changed, keptTurns, type KeptTurn, lines as linesIn, onKeptChange } from '../kept/store'
import type { Line } from './contract'
import { type Memory, memoryOf, SPOKEN } from './find'

export const keptLines = async (): Promise<Line[]> => answerOf((await linesIn('readonly')).getAll())

export async function keepLines(lines: readonly Line[]) {
  if (lines.length === 0) return
  const store = await linesIn('readwrite')
  for (const line of lines) store.put(line)
  const all: Line[] = await answerOf(store.getAll())
  const old = all.filter(({ kind }) => kind === 'moment').toSorted((a, b) => a.at - b.at)
  for (const line of old.slice(0, Math.max(0, all.length - MOST_LINES_KEPT))) store.delete(line.id)
  changed()
}

export async function forgetLines(ids: readonly string[]) {
  if (ids.length === 0) return
  const store = await linesIn('readwrite')
  for (const id of ids) store.delete(id)
  changed()
}

export async function forgetEverything() {
  await answerOf((await linesIn('readwrite')).clear())
  changed()
}

const short = (text: string) => (text.length > LONGEST_LINE ? `${text.slice(0, LONGEST_LINE - 1)}…` : text)

/** Something they signed is a memory by itself, so nothing has to be moved over from before. */
const fromTurn = ({ id, at, text, did, into }: KeptTurn): Line => ({
  id: `turn:${id}`,
  kind: 'moment',
  text: short(did ?? (into ? `You wrote in ${into.name}: “${text}”` : `You signed: “${text}”`)),
  who: [],
  said: 'you',
  at,
  from: id,
  where: into?.name,
})

const HEARD = { call: { you: 'In a call you said', them: 'In a call they said' }, video: { you: 'You said', them: 'In a video you watched they said' } } as const
/** What was heard in a call, as many sentences to a line as fit. We can't tell people apart, so it doesn't say who. */
function fromCall({ id, at, said, about, isWatched }: KeptCall): Line[] {
  const pieces: { by: 'you' | 'them'; text: string }[] = []
  for (const one of said) {
    if (one.by === 'gap') continue
    const last = pieces.at(-1)
    if (last?.by === one.by && last.text.length + one.text.length < LONGEST_LINE - 40) last.text += ` ${one.text}`
    else pieces.push({ by: one.by, text: one.text })
  }
  const heard = HEARD[isWatched ? 'video' : 'call']
  return pieces.map(({ by, text }, i) => ({ id: `${SPOKEN}${id}:${i}`, kind: 'moment', text: short(`${heard[by]}: “${text}”`), who: [...(about?.who ?? [])], said: by, at, from: id, where: about?.where, isCall: isWatched ? undefined : true }))
}

/** Everything there is to remember by. A moment that was put in words stands in for the sentence it's about. */
export async function everything(): Promise<Line[]> {
  const [lines, turns, calls] = await Promise.all([keptLines(), keptTurns(), keptCalls()])
  const told = new Set(lines.filter(({ kind }) => kind === 'moment').map(({ from }) => from))
  return [...lines, ...turns.filter(({ id }) => !told.has(id)).map(fromTurn), ...calls.flatMap(fromCall)]
}

let known: Promise<Memory> | undefined
onKeptChange(() => void (known = undefined))
/** Ready to be searched. Made once, and again after something changed. */
export const memoryNow = () =>
  (known ??= everything()
    .then(memoryOf)
    .catch((error: unknown) => {
      known = undefined
      throw error
    }))
