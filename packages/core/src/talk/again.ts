// Something was lost, and it's tried again by itself: at once, and then less and less often. It has an end, so nothing tries for ever.
// One timer, so one that was started before can't do anything any more.
export function newAgain(waitsMs: readonly number[], tries: () => void) {
  let times = 0,
    next: ReturnType<typeof setTimeout> | undefined
  const stop = () => {
    clearTimeout(next)
    next = undefined
  }
  return {
    /** It's gone, or the last try came to nothing. */
    lost() {
      const wait = waitsMs[times]
      if (next !== undefined || wait === undefined) return
      times += 1
      next = setTimeout(() => {
        next = undefined
        tries()
      }, wait)
    },
    /** Something changed, so it's worth a try right now, however often it was tried before. */
    now() {
      stop()
      times = 0
      tries()
    },
    found() {
      stop()
      times = 0
    },
    stop,
  }
}
