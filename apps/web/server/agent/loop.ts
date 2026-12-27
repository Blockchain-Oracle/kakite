// The turns it takes: ask the model, hand it what it asked for, ask again. Everything it touches is given to it, so all of it can be tried without any of them.
import type { AgentPart, DeviceGot, Doing } from '@app/core/agent/contract'
import { AGENT_MS, MOST_ROUNDS, MOST_WRONG, ROUND_NEEDS_MS } from '@app/core/constants/agent'
import type { PausedTurn, Thought } from '@app/core/mind/contract'

/** One entry of the conversation with the model. Only the model's own side knows its shape. */
export type Item = object
export type ToolCall = { id: string; name: string; given: unknown }
/** What the model said: something it wants, or its answer. */
export type Said<Answer> = { items: readonly Item[]; call?: ToolCall; answer?: Answer }
/** What the device is asked for. */
export type Need = Omit<Extract<AgentPart, { part: 'need' }>, 'part' | 'turn' | 'step'>

/** So far, and all that's needed to go on. */
export type Progress = {
  items: Item[]
  rounds: number
  /** Of its own time. */
  spent: number
  /** Answers that were wrong. */
  wrong: number
  /** The call that waits for the device, while it does. */
  waiting?: string
}
export const newProgress = (items: Item[]): Progress => ({ items, rounds: 0, spent: 0, wrong: 0 })

/** A tool of ours. It says what it's about to do before it does it. Asking the device ends this part of the turn. */
export type Tool = { doing: Doing; run: (signal: AbortSignal) => Promise<string> } | { need: Need }

export type Hands<Answer> = {
  model: (items: readonly Item[], how: { leftMs: number; /** No more asking: it has to answer now. */ isLast: boolean; signal: AbortSignal }) => Promise<Said<Answer>>
  tool: (call: ToolCall) => Promise<Tool | string>
  /** Checked, and in the shape our apps take. Or what's wrong with it, for the next try. */
  finish: (answer: Answer, isLastTry: boolean) => Promise<{ thought: Thought } | { wrong: string }>
  /** Keeps the turn until the device or the person answers. Unset when there's no room for it. */
  pause: () => PausedTurn | undefined
  /** As the model takes the result of a call, and a remark of ours. */
  asResult: (call: string, text: string) => Item
  asNote: (text: string) => Item
  signal: AbortSignal
  clock?: () => number
}

const LAST = 'There is no time to look any further. Answer now, with what you have. If something is missing, say so in the answer.'
const UNFINISHED: AgentPart = { part: 'thought', thought: { kind: 'unfinished' } }

export async function* takeTurns<Answer>(progress: Progress, { model, tool, finish, pause, asResult, asNote, signal, clock = Date.now }: Hands<Answer>): AsyncGenerator<AgentPart> {
  while (progress.rounds < MOST_ROUNDS) {
    const began = clock()
    const leftMs = AGENT_MS - progress.spent
    if (leftMs < ROUND_NEEDS_MS) break
    // Whatever is asked in this round, there has to be one more to answer in.
    const isLast = progress.rounds === MOST_ROUNDS - 1 || leftMs < 3 * ROUND_NEEDS_MS
    progress.rounds++
    const limit = AbortSignal.any([signal, AbortSignal.timeout(leftMs)])
    if (isLast) progress.items.push(asNote(LAST))
    const { items, call, answer } = await model(progress.items, { leftMs, isLast, signal: limit })
    progress.items.push(...items)
    const spend = () => void (progress.spent += clock() - began)

    if (call) {
      const wanted = await tool(call)
      if (typeof wanted === 'string') progress.items.push(asResult(call.id, wanted))
      else if ('need' in wanted) {
        spend()
        progress.waiting = call.id
        const paused = pause()
        return void (yield paused ? { part: 'need', ...paused, ...wanted.need } : UNFINISHED)
      } else {
        yield { part: 'doing', ...wanted.doing }
        progress.items.push(asResult(call.id, await wanted.run(limit)))
      }
      spend()
      continue
    }

    if (answer === undefined) break
    const checked = await finish(answer, progress.wrong === MOST_WRONG - 1)
    spend()
    if ('thought' in checked) {
      const { thought } = checked
      // Two Danas: once they pick one, it goes on with everything it found.
      return void (yield { part: 'thought', thought: thought.kind === 'ask' ? { ...thought, paused: pause() } : thought })
    }
    if (++progress.wrong >= MOST_WRONG) break
    progress.items.push(asNote(checked.wrong))
  }
  yield UNFINISHED
}

/** The device answered, or they picked. The turn can be taken up where it was. */
export function takeUp(progress: Progress, { got, picked }: { got?: DeviceGot; picked?: string }, { asResult, asPicked, asText }: Pick<Hands<never>, 'asResult'> & { asPicked: (picked: string) => Item; asText: (got: DeviceGot) => string }) {
  const { waiting } = progress
  progress.waiting = undefined
  if (waiting !== undefined) progress.items.push(asResult(waiting, got ? asText(got) : 'The device did not answer.'))
  if (picked !== undefined) progress.items.push(asPicked(picked))
}
