// One turn with the interpreter, as the two apps ask for it. It thinks on our server and looks in the apps they connected.
// What they kept, their calendar and their mail are here, so when it needs a few lines of those the turn waits and they're handed over.
import { localTime } from '../doing/api'
import { asSent } from '../memory/api'
import type { Line } from '../memory/contract'
import { asksMemory, bringToMind, isQuestion, lookBack } from '../memory/find'
import { memoryNow } from '../memory/store'
import type { MindRequest, PausedTurn, Thought } from '../mind/contract'
import { asLines } from '../mind/earlier'
import { asJson, type Call } from '../signing/ask'
import { askInParts } from '../signing/ask-parts'
import { type Looked, lookInApps, reachNow } from '../waiting/apps'
import { type AgentGoesOn, type AgentPart, type AgentStart, agentPart, type Doing } from './contract'

const askAgent = (asked: AgentStart | AgentGoesOn, { base, signal }: Call): AsyncGenerator<AgentPart> => askInParts(agentPart, '/api/agent', { base, signal, ...asJson(asked) })

/** What it had been given when it had to ask them something. With this it goes on instead of starting over. */
export type GoesOn = { paused: PausedTurn; known: readonly Line[]; missing: Looked['missing'] }
type Asked = Call & Omit<MindRequest, 'now' | 'remembered'> & { /** They may have switched it off. */ remembers: boolean; goesOn?: GoesOn }
/** What it's doing, and then what came of it, with the lines it was given to answer from. */
export type Thinking = { doing: Doing } | { thought: Thought; known: readonly Line[]; /** Apps on this device it's about, that couldn't be looked in. */ missing: Looked['missing'] }

export async function* think({ remembers, goesOn, base, signal, ...wanted }: Asked): AsyncGenerator<Thinking> {
  const { signed, front, must, told, earlier } = wanted
  const memory = remembers && must !== 'write' ? await memoryNow().catch(() => undefined) : undefined
  let known: readonly Line[] = []
  let missing: Looked['missing'] = []

  const start = (): AgentStart => {
    const before = earlier?.at(-1)
    // Only what goes along with the first ask. It may ask for more, so nothing depends on this guess.
    const isAsked = must === 'do' || must === 'know' || asksMemory(signed) || (before !== undefined && isQuestion(signed) && asksMemory(before.asked))
    // "And on Monday?" is still about the dentist.
    const about = isAsked && before ? `${before.asked} ${signed}` : signed
    known = memory ? bringToMind(memory, { signed: about, front, now: Date.now(), isAsked }) : []
    missing = []
    return {
      ...wanted,
      now: localTime(),
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      remembered: known.length > 0 ? { lines: known.map(asSent) } : undefined,
      has: must === 'write' ? { memory: false } : { memory: memory !== undefined && memory.lines.length > 0, ...reachNow() },
    }
  }

  let asked: AgentStart | AgentGoesOn = goesOn && told ? { ...goesOn.paused, picked: told.answer } : start()
  if (goesOn && told) ({ known, missing } = goesOn)
  let isFresh = !('turn' in asked)
  for (;;) {
    let need: Extract<AgentPart, { part: 'need' }> | undefined
    let isGone = false
    for await (const next of askAgent(asked, { base, signal })) {
      if (next.part === 'doing') yield { doing: next }
      else if (next.part === 'need') need = next
      else if (next.part === 'gone') isGone = true
      else {
        // What's in their own calendar or mail isn't on the web.
        const isTheirs = next.thought.kind === 'find' && missing.length > 0
        yield { thought: isTheirs ? { kind: 'unknown', question: signed } : next.thought, known: [...known, ...asLines(earlier)], missing }
        return
      }
    }
    if (isGone && !isFresh) {
      // It waited too long. Nothing had been done, so it's simply asked again, once.
      asked = start()
      isFresh = true
    } else if (need) {
      const { turn, step, words, days, mail } = need
      yield { doing: { doing: 'remembering' } }
      const looked = await lookInApps({ days, mail })
      const lines = [...looked.lines, ...(memory && words.length > 0 ? lookBack(memory, words, Date.now(), known) : [])]
      known = [...known, ...lines]
      missing = [...missing, ...looked.missing]
      asked = { turn, step, got: { lines: lines.map(asSent), calendar: looked.calendar, mail: looked.mail, missing: [...looked.missing] } }
      isFresh = false
    } else return void (yield { thought: { kind: 'unfinished' }, known, missing })
  }
}
