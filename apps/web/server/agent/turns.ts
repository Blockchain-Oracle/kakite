// Turns that wait for the person's device or for them to pick. Only in memory, for two minutes. After a restart they're gone, and nothing had been done.
import { randomBytes } from 'node:crypto'
import { LARGEST_TURN, MOST_TURNS, MOST_TURNS_EACH, TURN_KEPT_MS } from '@app/core/constants/agent'
import type { PausedTurn } from '@app/core/mind/contract'

export type Kept = { person: string; progress: { items: readonly object[]; rounds: number } }

export function openTurns<Turn extends Kept>(clock = Date.now) {
  const kept = new Map<string, { turn: Turn; step: number; until: number }>()
  const tidy = () => {
    for (const [id, { until }] of kept) if (until < clock()) kept.delete(id)
  }
  return {
    /** Waits under a name nobody can guess. The oldest of theirs makes room. */
    keep(turn: Turn): PausedTurn | undefined {
      tidy()
      if (JSON.stringify(turn.progress.items).length > LARGEST_TURN) return undefined
      const theirs = [...kept].filter(([, one]) => one.turn.person === turn.person)
      for (const [id] of theirs.slice(0, Math.max(0, theirs.length - MOST_TURNS_EACH + 1))) kept.delete(id)
      if (kept.size >= MOST_TURNS) return undefined
      const id = randomBytes(24).toString('base64url')
      const step = turn.progress.rounds
      kept.set(id, { turn, step, until: clock() + TURN_KEPT_MS })
      return { turn: id, step }
    },
    /** Once, by whoever it waits for. */
    take({ turn: id, step }: PausedTurn, person: string): Turn | undefined {
      tidy()
      const one = kept.get(id)
      if (!one || one.step !== step || one.turn.person !== person) return undefined
      kept.delete(id)
      return one.turn
    },
  }
}
