// Everybody who joined. One table: an email, when, and if their welcome went out.
import { Pool } from 'pg'

const MOST_CONNECTIONS = 5,
  MOST_TRIES = 8

export type Waiting = { id: string; email: string }

export class List {
  readonly #pool: Pool
  constructor(database: string) {
    this.#pool = new Pool({ connectionString: database, max: MOST_CONNECTIONS })
  }

  async open() {
    await this.#pool.query(`create table if not exists waitlist (
      id uuid primary key default gen_random_uuid(),
      email text not null unique,
      joined_at timestamptz not null default now(),
      welcomed_at timestamptz,
      tries int not null default 0,
      next_try_at timestamptz not null default now()
    )`)
  }

  /** True when the address is new. */
  async join(email: string) {
    const { rowCount } = await this.#pool.query(
      'insert into waitlist (email) values ($1) on conflict (email) do nothing',
      [email],
    )
    return rowCount === 1
  }

  /** Takes them out completely. Nothing about them stays. */
  async leave(id: string) {
    await this.#pool.query('delete from waitlist where id = $1', [id])
  }

  async isWell() {
    await this.#pool.query('select 1')
  }

  /** The next one who waits for their welcome. Taking it already sets the next try, each time twice as far away, so a crash in between never sends it in a circle. */
  async nextToWelcome(): Promise<Waiting | undefined> {
    const { rows } = await this.#pool.query<Waiting>(
      `
      update waitlist set tries = tries + 1, next_try_at = now() + interval '10 minutes' * power(2, tries)
      where id = (select id from waitlist where welcomed_at is null and tries < $1 and next_try_at <= now() order by joined_at limit 1 for update skip locked)
      returning id, email`,
      [MOST_TRIES],
    )
    return rows[0]
  }

  async welcomed(id: string) {
    await this.#pool.query('update waitlist set welcomed_at = now() where id = $1', [id])
  }

  /** It wasn't their fault, so this try doesn't count. */
  async waitUntil(id: string, when: Date) {
    await this.#pool.query('update waitlist set tries = greatest(tries - 1, 0), next_try_at = $2 where id = $1', [
      id,
      when,
    ])
  }

  /** An address that can't exist isn't tried again. */
  async giveUp(id: string) {
    await this.#pool.query('update waitlist set tries = $2 where id = $1', [id, MOST_TRIES])
  }

  async welcomedToday() {
    const { rows } = await this.#pool.query<{ n: number }>(
      "select count(*)::int as n from waitlist where welcomed_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'",
    )
    return rows[0]?.n ?? 0
  }

  async close() {
    await this.#pool.end()
  }
}
