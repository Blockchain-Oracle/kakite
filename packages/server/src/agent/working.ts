// One job while somebody works on it: its row, what they have, and everything that's saved, paid and remembered on the way.
import { MOST_ASKED, type Link, type Step } from '@kakite/core/kept/job'
import { eq } from 'drizzle-orm'
import type { Connected } from '../apps/connected.ts'
import { db } from '../db/index.ts'
import { jobs } from '../db/schema.ts'
import type { Codes } from '../apps/what-came-back.ts'
import { answer, FREE, inTurn, stoppedSays, type Call, type Change, type Row } from '../kept/jobs.ts'
import type { Pay } from '../kinds.ts'
import { giveBack, take, type Asker } from '../limits.ts'
import { rememberedFor, type Remembers } from '../memory.ts'
import { think, type Item, type Tool } from '../openai.ts'
import type { textsOf } from '../ai/their-words.ts'
import { saidIn, type ByName } from './heard.ts'

const BRAIN = 'gpt-6.2-sol'
const MOST_WRITTEN = 8_000,
  THINKS_WITHIN_MS = 90_000
/** Held for one question beside a round. What it didn't cost goes back. */
const A_QUESTION_MICROS = 60_000
/** Longer than any single step. After it, whoever had the job is gone. */
export const HOLDS_MS = 150_000
/** So many jobs are looked after at once. */
export const MOST_AT_ONCE = 20
const LOOKS_IF_STOPPED_MS = 2_000

/** Somebody else has it now, or it was stopped. Then nothing more is done. */
export class NotOurs extends Error {}

type Its = {
  row: Row
  /** Whoever has it right now. */ holder: string
  asker: Asker & { name: string }
  texts: Awaited<ReturnType<typeof textsOf>>
  apps: Connected[]
  /** What's remembered and goes along with this one. Looked up once for each thing they say. */
  memory: { said: string; has: Remembers }
  /** Handed in, because every tool needs this file. */ own: ByName
}

export class Working {
  row: Row
  private readonly holder: string
  readonly asker: Its['asker']
  readonly texts: Its['texts']
  readonly apps: Connected[]
  readonly own: ByName
  /** An app's long codes and our short names for them. More are only added, and they're saved with whatever is saved next. */
  readonly codes: Codes
  memory: Its['memory'] | undefined
  /** They read it in a question, and said yes. */
  readonly agreed: string[] = []
  /** Where somebody else found it, when that's how it looked. */
  pages: Link[] = []
  /** What was spent since the last thought. It's written down with the next one. */
  unsaved = { micros: 0, ms: 0 }

  constructor({ row, holder, asker, texts, apps, memory, own }: Its) {
    this.row = row
    this.holder = holder
    this.asker = asker
    this.texts = texts
    this.apps = apps
    this.memory = memory
    this.own = own
    this.codes = { ...row.codes }
  }

  get heard() {
    return this.row.heard as Item[]
  }
  /** They've had an answer here already. All of that would go out of sight if it moved to another one. */
  get isTalk() {
    return this.row.talked.length > 1
  }
  /** Everything they said themselves, also what the brain hasn't heard yet. */
  get saidAll() {
    return [saidIn(this.heard), ...this.row.saidSince].join('\n')
  }
  /** What they've signed for this, all of it. */
  get asked() {
    return saidIn(this.heard).slice(0, MOST_ASKED)
  }

  /** Whoever pressed Stop meanwhile wins. `anyway`: something was really done by then, and that's told all the same. `also` is saved in the same step, or neither is. */
  async save(
    change: (now: Row) => Change,
    {
      anyway = false,
      also,
    }: { anyway?: boolean; also?: (turn: Parameters<Parameters<typeof inTurn>[1]>[0]) => Promise<unknown> } = {},
  ) {
    const saved = await inTurn(this.row.owner, async (turn) => {
      const now = await turn.of(this.row.id),
        ours = now.heldBy === this.holder && now.stands === 'going'
      if (!ours && !anyway) return undefined
      const to = {
        ...change(now),
        ...(Object.keys(this.codes).length > Object.keys(now.codes).length && { codes: this.codes }),
      }
      await also?.(turn)
      const row = await turn.write(now.id, {
        ...to,
        ...(ours
          ? { heldUntil: new Date(Date.now() + HOLDS_MS) }
          : now.stands === 'stopped' && { shows: { ...now.shows, says: stoppedSays(to.steps ?? now.steps) }, ...FREE }),
      })
      return { row, ours }
    })
    if (!saved?.ours) throw new NotOurs()
    this.row = saved.row
  }
  async remembers(): Promise<Remembers> {
    const said = this.saidAll
    if (this.memory?.said !== said) this.memory = { said, has: await rememberedFor(this.row.owner, said) }
    return this.memory.has
  }
  /** Shown while it goes on. The same step again is the same line. */
  step(
    id: string,
    to: Partial<Step> & Pick<Step, 'says' | 'stands'>,
    more: (now: Row) => Change = () => ({}),
    how: Parameters<Working['save']>[1] = {},
  ) {
    return this.save(
      (now) => ({
        steps: now.steps.some((one) => one.id === id)
          ? now.steps.map((one) => (one.id === id ? { ...one, ...to } : one))
          : [...now.steps, { id, ...to }],
        ...more(now),
      }),
      how,
    )
  }
  hear =
    (...items: Item[]) =>
    (now: Row): Change => ({ heard: [...now.heard, ...items] })
  /** It can't go on by itself, and they see why. Nobody thinks about it. */
  async stuck(says: string, more: { again?: true } = {}) {
    await this.save(() => ({ stands: 'stuck', shows: { says, ...more }, ...FREE }))
    return false
  }
  /** That's all that came of it, and the brain goes on. */
  async back(call: Call, output: unknown) {
    await this.save(this.hear(answer(call, output)))
    return true
  }
  hidden(content: unknown) {
    return Array.isArray(content)
      ? content.map((part: { text?: string }) => (part.text ? { ...part, text: this.texts.hide(part.text) } : part))
      : this.texts.hide(String(content))
  }
  filled = <T>(value: T): T =>
    (typeof value === 'string'
      ? this.texts.fill(value)
      : Array.isArray(value)
        ? value.map(this.filled)
        : typeof value === 'object' && value !== null
          ? Object.fromEntries(Object.entries(value).map(([name, is]) => [name, this.filled(is)]))
          : value) as T

  /** Room is taken before anything is asked, and what it didn't cost goes back. It counts for this person's day, and for this job. */
  async paid<T>(most: number, work: (cost: (micros: number) => void) => Promise<T>): Promise<T> {
    const held = await take(this.asker, 'thinking', most, { least: 1 })
    let spent = 0
    try {
      return await work((micros) => {
        spent += micros
        this.unsaved.micros += micros
      })
    } finally {
      await giveBack(held, this.row.owner, spent, spent)
    }
  }
  readonly pay: Pay = (work) => this.paid(A_QUESTION_MICROS, work)
  /** One question to the brain, for this person. */
  thinks(asks: { input: Item[]; tools: Tool[]; cost: (micros: number) => void }) {
    return think({
      ...asks,
      model: BRAIN,
      person: this.row.owner,
      most: MOST_WRITTEN,
      signal: AbortSignal.timeout(THINKS_WITHIN_MS),
    })
  }
  /** Files are big, so those of one job are brought and read one after the other. */
  private bringing = Promise.resolve<unknown>(undefined)
  oneByOne<T>(work: () => Promise<T>): Promise<T> {
    const mine = this.bringing.then(work)
    this.bringing = mine.catch(() => {})
    return mine
  }
  /** Something that takes a minute. It ends early once they've pressed Stop. */
  async whileOurs<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const stopped = new AbortController(),
      look = async () => {
        const [now] = await db()
          .select({ stands: jobs.stands, by: jobs.heldBy })
          .from(jobs)
          .where(eq(jobs.id, this.row.id))
        if (now?.stands !== 'going' || now.by !== this.holder) stopped.abort()
      }
    const timer = setInterval(() => {
      void look().catch(() => {})
    }, LOOKS_IF_STOPPED_MS)
    try {
      const its = await work(stopped.signal)
      if (stopped.signal.aborted) throw new NotOurs()
      return its
    } finally {
      clearInterval(timer)
    }
  }
}
