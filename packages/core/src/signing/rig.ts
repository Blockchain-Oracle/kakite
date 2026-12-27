// Everything a turn holds open: the camera, the recording, the live line and the hand finder.
// One owner, so leaving a turn, for any reason, turns all of it off.
import { fromCallback } from 'xstate'
import { CameraError, FilmLost, type CameraTrouble, type Picture, cameraIsAllowed, openCamera, playClip } from './camera'
import { type Failure, SigningError, type Words } from './contract'
import { followHands, hasHandFinder } from './hands'
import { type Line, takeLine } from './line'
import { startRecording } from './recording'
import { type Help, type Sight, watchHands } from './watch'

export type Source = { kind: 'camera'; deviceId?: string } | { kind: 'sample'; id: string; url: string }

export type RigInput = {
  source: Source
  base?: string
  onSight?: (sight: Sight) => void
  takeOver?: boolean
  /** A call that's going on lends its own line, which is already open. */
  lend?: () => Line | undefined
}
export type RigOrder = { type: 'stop' } | { type: 'drop-line' }
export type RigReport =
  /** The browser is about to ask whether we may use the camera. */
  | { type: 'asking' }
  | { type: 'picture'; stream: MediaStream; mirrored: boolean }
  | { type: 'sign-now' }
  | { type: 'help'; help?: Help }
  /** The hand finder is running, and whether it has seen a hand yet. */
  | { type: 'watching'; seen: boolean }
  | { type: 'finished' }
  | { type: 'words'; words: Words }
  | { type: 'line-lost'; why: Failure }
  | { type: 'clip'; clip?: Blob }
  | { type: 'trouble'; trouble: CameraTrouble | 'other-tab' | 'film-lost' }

const LOCK = 'signing'
const LAST_PICTURE_MS = 80

export const rig = fromCallback<RigOrder, RigInput>(({ input, receive, sendBack }) => {
  const report = (event: RigReport) => sendBack(event)
  let over = false
  const undo: (() => void)[] = []
  const later = (work: () => void) => (over ? work() : void undo.push(work))

  let line: Line | undefined
  let stop: (() => void) | undefined

  const run = async () => {
    if (!(await holdTheCamera(input.takeOver, later, () => report({ type: 'trouble', trouble: 'other-tab' })))) return
    // The line is the slow part, so it starts first, unless the browser is about to ask about the camera.
    const isAsking = input.source.kind === 'camera' && !(await cameraIsAllowed())
    if (over) return
    if (isAsking) report({ type: 'asking' })
    const take = () => input.lend?.() ?? takeLine(input.base)
    const early = isAsking ? undefined : take()
    if (early) {
      later(early.close)
      early.connect().catch(() => {}) // Heard again when it's opened.
    }
    const picture = await (input.source.kind === 'camera' ? openCamera(input.source.deviceId) : playClip(input.source.url))
    later(picture.close)
    if (over) return
    report({ type: 'picture', stream: new MediaStream([picture.track]), mirrored: picture.mirrored })

    // Filming starts with the camera, so losing the line never loses what was signed.
    const recorder = startRecording(picture.track)
    later(() => void recorder.stop())
    stop = () => {
      stop = undefined
      line?.finish()
      const recorded = recorder.stop()
      // The camera light goes off now, not when the words arrive. The blink first lets the screen hold the last picture.
      setTimeout(picture.close, LAST_PICTURE_MS)
      void recorded.then((clip) => {
        report({ type: 'clip', clip })
      })
    }
    // Unplugged, taken by another app, or the phone locked: keep what was filmed so far.
    for (const gone of ['ended', 'mute']) picture.track.addEventListener(gone, () => report({ type: 'finished' }))
    void picture.ended.then(() => report({ type: 'finished' }))

    line = early ?? take()
    if (!early) later(line.close)
    const signNow = () => {
      if (over) return
      recorder.markStart()
      report({ type: 'sign-now' })
      watch(picture, input, report, later)
      void picture.begin()
    }
    await line
      .open(picture.track, {
        onWords: (words) => report({ type: 'words', words }),
        onLost: (why) => report({ type: 'line-lost', why: why instanceof SigningError ? why.failure : 'offline' }),
      })
      .then(signNow, signNow)
  }

  receive((order) => {
    if (order.type === 'stop') stop?.()
    if (order.type === 'drop-line') line?.close()
  })
  run().catch((error: unknown) =>
    report({ type: 'trouble', trouble: error instanceof CameraError ? error.trouble : error instanceof FilmLost ? 'film-lost' : 'camera-none' }),
  )

  return () => {
    over = true
    for (const work of undo.toReversed()) work()
  }
})

function watch(picture: Picture, input: RigInput, report: (event: RigReport) => void, later: (work: () => void) => void) {
  // An example ends by itself, so its hands are followed only if that costs nothing. Fetching the finder now would hold up the reading.
  if (input.source.kind === 'sample' && !hasHandFinder()) return
  const judge = watchHands(performance.now())
  let help: Help | undefined
  let seen: boolean | undefined
  later(
    followHands(picture.track, (sight) => {
      input.onSight?.(sight)
      if (!seen && seen !== sight.hands.length > 0) {
        seen = sight.hands.length > 0
        report({ type: 'watching', seen })
      }
      const says = judge(sight, performance.now())
      if (says.help !== help) report({ type: 'help', help: (help = says.help) })
      // A sample clip ends when it ends.
      if (says.finished && input.source.kind === 'camera') report({ type: 'finished' })
    }),
  )
}

/** Two tabs filming at once would fight over the camera and spend twice. */
function holdTheCamera(takeOver: boolean | undefined, later: (work: () => void) => void, onTaken: () => void) {
  if (!navigator.locks) return Promise.resolve(true)
  return new Promise<boolean>((resolve) => {
    navigator.locks
      .request(LOCK, takeOver ? { steal: true } : { ifAvailable: true }, (lock) => {
        if (!lock) {
          onTaken()
          resolve(false)
          return undefined
        }
        resolve(true)
        return new Promise<void>((release) => {
          later(release)
        })
      })
      .catch(onTaken) // Another tab took over.
  })
}
