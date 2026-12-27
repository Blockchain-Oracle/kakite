// Which cards were pressed, so none happens twice: not by two presses, not by an old copy, not after a restart.
// Kept for a day: a number we made up, how it went and when. Nothing of what was in it.
import type { DatabaseSync } from 'node:sqlite'

const DAY_MS = 86_400_000
/** Longer than any answer is waited for. After this nobody is still at it. */
const GOING_FOR_MS = 60_000

export type Before = 'done' | 'unsure' | 'going'
export type Pressed = ReturnType<typeof openPressed>

export function openPressed(database: DatabaseSync) {
  database.exec('create table if not exists pressed (id text primary key, how text not null, at integer not null) strict;')
  const add = database.prepare("insert into pressed (id, how, at) values (:id, 'going', :now) on conflict (id) do nothing")
  const find = database.prepare('select how, at from pressed where id = :id')
  const set = database.prepare('update pressed set how = :how, at = :now where id = :id')
  /** Only the one that finds it still like that gets it. */
  const takeOver = database.prepare("update pressed set how = 'going', at = :now where id = :id and at = :at")
  const remove = database.prepare('delete from pressed where id = :id')
  const forget = database.prepare('delete from pressed where at < :before')

  return {
    /** This press may go on, or how an earlier one went. `isAgain`: they know it may have happened, and want it all the same. */
    start: (id: string, isAgain = false, now = Date.now()): Before | undefined => {
      forget.run({ before: now - DAY_MS })
      if (add.run({ id, now }).changes === 1) return undefined
      const { how, at } = find.get({ id }) as { how: Before; at: number }
      const before = how === 'going' && now - at > GOING_FOR_MS ? 'unsure' : how
      if (before !== 'unsure' || !isAgain) return before
      return takeOver.run({ id, at, now }).changes === 1 ? undefined : 'going'
    },
    end: (id: string, how: 'done' | 'unsure', now = Date.now()) => void set.run({ id, how, now }),
    /** Nothing happened, so it may be pressed again. */
    reset: (id: string) => void remove.run({ id }),
  }
}
