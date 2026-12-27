// The one film on the screen. The strip moves it, the lines jump in it, and both hear where it is.
type Heard = (at: number) => void

const HAPPENS = ['play', 'pause', 'seeked', 'timeupdate'] as const

export function createPlayer() {
  let video: HTMLVideoElement | undefined
  let frame = 0
  const listeners = new Set<Heard>()

  const tell = () => {
    cancelAnimationFrame(frame)
    if (!video) return
    for (const hear of listeners) hear(video.currentTime)
    if (!video.paused) frame = requestAnimationFrame(tell)
  }
  const play = () => void video?.play().catch(() => {})

  return {
    /** For the video's `ref`. */
    attach: (element: HTMLVideoElement) => {
      video = element
      for (const name of HAPPENS) element.addEventListener(name, tell)
      return () => {
        cancelAnimationFrame(frame)
        for (const name of HAPPENS) element.removeEventListener(name, tell)
        video = undefined
      }
    },
    /** Its address is taken back when the film changes. */
    load: (film: Blob) => {
      const [element, address] = [video, URL.createObjectURL(film)]
      if (element) element.src = address
      return () => {
        element?.removeAttribute('src')
        URL.revokeObjectURL(address)
      }
    },
    at: () => video?.currentTime ?? 0,
    isPlaying: () => video !== undefined && !video.paused,
    goTo: (at: number) => {
      if (video) video.currentTime = at
    },
    /** Somewhere to begin, unless they've moved it already. */
    startAt: (at: number) => {
      const element = video
      const go = () => {
        if (element?.paused && element.currentTime === 0) element.currentTime = at
      }
      if (element && element.readyState >= HTMLMediaElement.HAVE_METADATA) go()
      else element?.addEventListener('loadedmetadata', go, { once: true })
      return () => element?.removeEventListener('loadedmetadata', go)
    },
    play,
    toggle: () => (video?.paused ? play() : video?.pause()),
    listen: (hear: Heard) => {
      listeners.add(hear)
      hear(video?.currentTime ?? 0)
      return () => void listeners.delete(hear)
    },
  }
}

export type Player = ReturnType<typeof createPlayer>
