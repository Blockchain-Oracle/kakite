// The prototype's evening. The time goes on from there, so whatever counts down still does.
export function setClock(at: Date) {
  const Real = Date,
    ahead = at.getTime() - Real.now()
  class Pretend extends Real {
    constructor(...from: [] | [string | number | Date] | [number, number, ...number[]]) {
      // oxlint-disable-next-line typescript/no-explicit-any -- a date can be made in seven ways, and all of them stay as they are
      super(...((from.length ? from : [Real.now() + ahead]) as [any]))
    }
    static override now = () => Real.now() + ahead
  }
  globalThis.Date = Pretend as DateConstructor
}
/** So much time goes by at once, for whoever counts how long something has been. */
export function passes(ms: number) {
  const now = performance.now.bind(performance)
  performance.now = () => now() + ms
}
