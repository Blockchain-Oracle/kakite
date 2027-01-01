// How much louder than the room somebody was. A phone that's further away hears both, and makes both louder.
const LOUD = { keptMs: 10_000, /** So much of what was heard lately is the room itself. */ room: 0.2, leastLooks: 5 }

export function newHowLoud() {
  const looks: { at: number; level: number }[] = []
  return {
    /** What it gives back: how often it was looked at lately. */
    look(level: number, at = performance.now()) {
      looks.push({ at, level })
      while (looks[0] && at - looks[0].at > LOUD.keptMs) looks.shift()
      return looks.length
    },
    since(from: number) {
      if (looks.length < LOUD.leastLooks) return undefined
      const during = looks
          .filter(({ at }) => at >= from)
          .map(({ level }) => level)
          .toSorted((a, b) => b - a),
        all = looks.map(({ level }) => level).toSorted((a, b) => a - b)
      if (!during.length) return undefined
      const top = during.slice(0, Math.max(1, Math.ceil(during.length / 2)))
      return top.reduce((sum, one) => sum + one, 0) / top.length - all[Math.floor(all.length * LOUD.room)]!
    },
  }
}
