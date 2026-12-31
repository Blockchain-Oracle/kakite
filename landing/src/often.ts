/** How often somebody may do one thing in an hour. Only in memory, and forgotten after that hour. */
export class Often {
  readonly #most: number
  readonly #seen = new Map<string, number>()
  constructor(most: number) {
    this.#most = most
  }

  isOver(who: string) {
    return (this.#seen.get(who) ?? 0) >= this.#most
  }

  may(who: string) {
    if (this.isOver(who)) return false
    if (!this.#seen.has(who)) setTimeout(() => this.#seen.delete(who), 3_600_000).unref()
    this.#seen.set(who, (this.#seen.get(who) ?? 0) + 1)
    return true
  }
}
