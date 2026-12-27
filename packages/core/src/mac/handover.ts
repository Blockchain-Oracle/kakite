// A video dropped on the panel is opened by the window. Both are our own pages, so the browser hands it over between them:
// no path is passed round, and nothing is copied.
const NAME = 'kakite-video'
type Said = { is: 'here' | 'anyone' } | { is: 'video'; film: File }

function join(hear: (said: Said) => void) {
  const channel = new BroadcastChannel(NAME)
  channel.addEventListener('message', ({ data }: MessageEvent<Said>) => hear(data))
  return { say: (said: Said) => channel.postMessage(said), leave: () => channel.close() }
}

/** In the window: takes every video that's handed over, now and later. */
export function takeVideos(onVideo: (film: File) => void) {
  const { say, leave } = join((said) => {
    if (said.is === 'anyone') say({ is: 'here' })
    if (said.is === 'video') onVideo(said.film)
  })
  say({ is: 'here' })
  return leave
}

/** In the panel: waits until the window is there, then gives it the video. */
export function handOver(film: File) {
  let isGiven = false
  const { say, leave } = join((said) => {
    if (said.is !== 'here' || isGiven) return
    isGiven = true
    say({ is: 'video', film })
    leave()
  })
  say({ is: 'anyone' })
}
