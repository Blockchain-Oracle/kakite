// One stage holds still while the page scrolls behind it, and how far it has scrolled decides which job is on.

/** In screens: how far apart two jobs are, and how long the last one stays before the page lets go. */
const STEP = 0.5
const TAIL = 0.3

export const lengthOf = (first: number, count: number) => first + STEP * (count - 1) + TAIL

export type Steps = {
  /** The scroll position that shows this job. */
  topOf: (job: number) => number
  /** True while the stage is holding still, so the page can scroll without anyone seeing it move. */
  isHolding: () => boolean
  stop: () => void
}

/** Undefined where the stage has no room to hold still, such as for someone who asked for less movement. */
export function followSteps(track: HTMLElement, stage: HTMLElement, first: number, count: number, onJob: (job: number) => void): Steps | undefined {
  const travel = () => track.offsetHeight - stage.offsetHeight
  if (travel() < innerHeight * STEP) return undefined
  const moved = () => stage.getBoundingClientRect().top - track.getBoundingClientRect().top
  const screen = () => travel() / lengthOf(first, count)
  let frame = 0
  const read = () => {
    frame = 0
    const nearest = Math.round((moved() / screen() - first) / STEP)
    onJob(Math.min(count - 1, Math.max(0, nearest)))
  }
  const ask = () => {
    frame ||= requestAnimationFrame(read)
  }
  addEventListener('scroll', ask, { passive: true })
  addEventListener('resize', ask)
  ask()
  return {
    topOf: (job) => scrollY + track.getBoundingClientRect().top - (Number.parseFloat(getComputedStyle(stage).top) || 0) + (first + STEP * job) * screen(),
    isHolding: () => moved() > 1 && moved() < travel() - 1,
    stop: () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', ask)
      removeEventListener('resize', ask)
    },
  }
}
