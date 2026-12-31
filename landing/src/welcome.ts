// Sends each person who joined their one welcome.
import { Resend } from 'resend'
import { letter } from './letter.tsx'
import type { List } from './list.ts'
import { settings } from './settings.ts'

const LOOK_AGAIN = 5 * 60_000,
  BETWEEN = 600,
  TODAY_IS_FULL = new Set(['daily_quota_exceeded', 'monthly_quota_exceeded'])
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))
const tomorrow = () => {
  const day = new Date()
  day.setUTCHours(24, 5, 0, 0)
  return day
}

export class Welcome {
  readonly #list: List
  readonly #resend = settings.resend ? new Resend(settings.resend) : undefined
  #busy = false
  #again = false
  #clock: NodeJS.Timeout | undefined
  constructor(list: List) {
    this.#list = list
  }

  get isOn() {
    return !!this.#resend
  }

  start() {
    if (!this.isOn) return
    this.#clock = setInterval(() => this.look(), LOOK_AGAIN)
    this.look()
  }
  stop() {
    clearInterval(this.#clock)
  }

  /** Somebody joined, or it's time to look again. Only one round at a time. */
  look() {
    if (!this.isOn) return
    if (this.#busy) {
      this.#again = true
      return
    }
    this.#busy = true
    this.#round()
      .catch((error: unknown) => console.error('welcome:', error instanceof Error ? error.message : error))
      .finally(() => {
        this.#busy = false
        if (this.#again) {
          this.#again = false
          this.look()
        }
      })
  }

  async #round() {
    for (;;) {
      if ((await this.#list.welcomedToday()) >= settings.welcomesADay) return
      const next = await this.#list.nextToWelcome()
      if (!next) return
      const off = `${settings.address}/off/${next.id}`
      const { error } = await this.#resend!.emails.send(
        {
          from: settings.from,
          to: next.email,
          ...(await letter(settings.address, off)),
          headers: { 'List-Unsubscribe': `<${off}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        },
        { idempotencyKey: `welcome/${next.id}` },
      ) // the same letter is never sent twice, even if we stop right after sending
      if (!error) await this.#list.welcomed(next.id)
      else {
        console.error('welcome:', error.name) // never whose
        if (TODAY_IS_FULL.has(error.name)) return this.#list.waitUntil(next.id, tomorrow())
        if (error.name === 'validation_error' && /`to`/.test(error.message)) await this.#list.giveUp(next.id)
      }
      await sleep(BETWEEN)
    }
  }
}
