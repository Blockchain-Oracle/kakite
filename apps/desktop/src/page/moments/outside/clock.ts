// The prototype's evening. The time goes on from there, so whatever counts down still does.
export function setClock(at: Date) {
  const Real = Date
  let ahead = at.getTime() - Real.now()
  class Pretend extends Real {
    constructor(...from: [] | [string | number | Date] | [number, number, ...number[]]) {
      // oxlint-disable-next-line typescript/no-explicit-any -- a date can be made in seven ways, and all of them stay as they are
      super(...((from.length ? from : [Real.now() + ahead]) as [any]))
    }
    static override now = () => Real.now() + ahead
  }
  globalThis.Date = Pretend as DateConstructor
  sleeps = (ms) => {
    ahead += ms
  }
  keepsTimers()
}
/** The computer slept so long: the time went on, and the page stood still. */
export let sleeps = (_ms: number) => {}
/** So much time goes by at once, for whoever counts how long something has been. */
export function passes(ms: number) {
  const now = performance.now.bind(performance)
  performance.now = () => now() + ms
}

/** Shorter than this, and a moment can just wait for it. */
const LONG_MS = 3_000,
  waiting = new Map<number, { runs: () => void; due: number }>()
function keepsTimers() {
  const real = window.setTimeout.bind(window),
    stops = window.clearTimeout.bind(window)
  window.setTimeout = ((runs: () => void, ms = 0, ...rest: []) => {
    const id = real(() => (waiting.delete(id), runs(...rest)), ms)
    if (ms >= LONG_MS) waiting.set(id, { runs, due: performance.now() + ms })
    return id
  }) as typeof window.setTimeout
  window.clearTimeout = (id) => {
    waiting.delete(id as number)
    stops(id)
  }
}
/** So much time goes by, and whatever waited for something in it happens now, one after the other. */
export function waits(ms: number) {
  const until = performance.now() + ms,
    its = [...waiting].filter(([, { due }]) => due <= until).toSorted(([, a], [, b]) => a.due - b.due)
  for (const [id] of its) window.clearTimeout(id)
  passes(ms)
  for (const [, { runs }] of its) runs()
}
