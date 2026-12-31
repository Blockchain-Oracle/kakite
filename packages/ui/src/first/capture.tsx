import { asFault } from '@kakite/core/faults'
import { newTurn, type Turn } from '@kakite/core/signing/turn'
import { X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { isUsedUp } from '../engine/signing.ts'
import { useSecondsLeft } from '../use/signing.ts'
import { useCamera } from '../use/camera.ts'
import { useAudience } from '../data/audience.ts'
import { device } from '../data/this-device.ts'
import { Shown } from '../frame/signing/frame.tsx'
import { useTakesCamera } from '../frame/waves.ts'
import { Movement } from '../parts/moving-line.tsx'
import { whenAgain } from '../parts/when.ts'
import { Above } from './above.tsx'
import { prompts } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'
import type { Engine } from '../engine/engine.ts'
import { useEngine } from '../use/provider.tsx'

type CaptureProps = {
  back: () => void
  type: () => void
  result: (text: string) => void
  first?: boolean
  confirmYes?: boolean
  prompt?: string
  children?: ReactNode
}

export const affirmative = (words: string) =>
  /^(?:yes|yes please|yes, please|that’s fine|that's fine)[.!]?$/i.test(words.trim())

export function Capture(props: CaptureProps) {
  const [attempt, retry] = useState(0)
  const { yes } = useCamera()
  const left = useSecondsLeft()
  const unavailable = !yes || isUsedUp(left)
  if (unavailable)
    return (
      <Stage words={prompts.type} back={props.back}>
        <p>
          {!yes
            ? 'The camera is off.'
            : left?.until
              ? 'No more signing until ' + whenAgain(left.until) + '.'
              : 'No more signing for now.'}
        </p>
        <Actions>
          <button className="fm-go" onClick={props.type}>
            Type instead
          </button>
        </Actions>
      </Stage>
    )
  return <Attempt key={attempt} {...props} retry={() => retry((n) => n + 1)} />
}

// No Library, job dispatcher or offline recording queue in a practice turn.
// Closing it invalidates pending results, even if the provider finishes later.
async function finishFilm(turn: Turn, engine: Engine, gone: AbortSignal) {
  const parts = await turn.rest()
  const words: string[] = []
  for (const part of parts) {
    if (gone.aborted || !engine.camera.now().yes) return
    words.push(typeof part === 'string' ? part : await engine.signing.readFilm(part, { careful: false, gone }))
  }
  return words.join(' ').trim()
}

function Attempt({
  back,
  type,
  retry,
  result,
  first,
  prompt,
  children,
  confirmYes,
}: CaptureProps & { retry: () => void }) {
  const { sharing } = useAudience()
  const engine = useEngine()
  useTakesCamera()
  const [introducing, introduce] = useState(Boolean(first))
  const [turn] = useState(() => {
    const { id, hand } = engine.camera.now()
    return newTurn({
      server: engine.signing.lineServer(),
      signer: engine.me.ways().signer,
      camera: id,
      hand,
      waits: true,
      firstVisit: true,
      starting: () => introduce(false),
    })
  })
  const now = useSyncExternalStore(turn.listen, () => turn.now)
  const [problem, show] = useState('')
  const active = useRef(false)
  const reading = useRef<AbortController | undefined>(undefined)
  const given = useEffectEvent((words: string) => {
    if (!active.current || !engine.camera.now().yes) return
    if (!words.trim()) return show('I didn’t catch that. Please try again.')
    active.current = false
    result(words.trim())
  })
  const cancel = useEffectEvent(type)
  const escape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    event.preventDefault()
    back()
  })
  useEffect(() => {
    active.current = true
    const stop = () => {
      active.current = false
      reading.current?.abort()
      turn.discard()
    }
    const off = engine.me.whenLeft(() => {
      stop()
      cancel()
    })
    const hide = () => {
      if (document.hidden) {
        stop()
        cancel()
      }
    }
    document.addEventListener('visibilitychange', hide)
    document.addEventListener('keydown', escape)
    // Strict Mode may discard the first mount before any device should open.
    let live = true
    queueMicrotask(() => {
      if (live && active.current && !document.hidden) turn.begin()
    })
    return () => {
      live = false
      off()
      document.removeEventListener('visibilitychange', hide)
      document.removeEventListener('keydown', escape)
      stop()
      void engine.signing.lookAtLeft()
    }
  }, [engine, turn])
  const { phase, fault, picture, help } = now
  useEffect(() => {
    if (first && fault?.code === 'camera-off' && active.current) cancel()
  }, [first, fault])
  useEffect(() => {
    if ((phase !== 'read' && phase !== 'film') || fault || !active.current) return
    const transfer = new AbortController()
    reading.current = transfer
    const accept = async () => {
      const text = phase === 'read' ? turn.now.words : await finishFilm(turn, engine, transfer.signal)
      if (text === undefined || transfer.signal.aborted) return
      if (confirmYes && affirmative(text)) {
        // A missing “don't” must not enable automatic suggestions or
        // ask for system access. Check the same signing a second way.
        const clips = await turn.films()
        if (clips.length !== 1 || !clips[0] || !engine.camera.now().yes) return cancel()
        const careful = await engine.signing.readFilm(clips[0], { careful: true, gone: transfer.signal })
        if (transfer.signal.aborted) return
        if (!affirmative(careful)) return cancel()
      }
      if (!transfer.signal.aborted) given(text)
    }
    void accept().catch((error) => {
      if (!transfer.signal.aborted) show(asFault(error).says)
    })
    return () => {
      transfer.abort()
      reading.current = undefined
    }
  }, [phase, fault, turn, engine, confirmYes])

  const failure =
    problem ||
    fault?.says ||
    (phase === 'nothing' || phase === 'failed' || phase === 'stopped' ? 'I didn’t catch that. Please try again.' : '')
  if (failure)
    return (
      <Stage words={prompts.type} back={back}>
        <p role="status">{failure}</p>
        <Actions>
          <button className="fm-go" onClick={type}>
            Type instead
          </button>
          <button className="fm-or" onClick={retry}>
            Try again
          </button>
          {device().openCameraSwitch && (
            <button className="fm-quiet" onClick={device().openCameraSwitch}>
              Camera settings
            </button>
          )}
        </Actions>
      </Stage>
    )
  const ready = phase === 'watching'
  const checking = ready && introducing && !now.framed && !now.signing
  const seeing = ready && introducing && !checking && !now.signing
  const waiting = phase === 'opening'
  const begin = () => introduce(false)
  const title = waiting
    ? prompts.allow
    : checking
      ? help === 'dark'
        ? 'Turn on a light.'
        : help === 'two'
          ? 'Which one are you?'
          : 'A little further back.'
      : seeing
        ? prompts.see
        : phase === 'film'
          ? prompts.wait
          : ready
            ? (prompt ?? prompts.sign)
            : 'Reading your signs…'
  const tip = checking
    ? ''
    : help === 'dark'
      ? 'Turn on a light.'
      : help === 'no-hands'
        ? 'A little further back.'
        : help === 'two'
          ? 'Which one are you?'
          : now.busy
            ? 'Many people are signing. I’ll read your video when you finish.'
            : now.weak
              ? 'Slow internet.'
              : now.blind
                ? 'Press Done when you finish.'
                : ''
  return (
    <Stage
      page={Boolean(children)}
      centre={!children && !waiting && !seeing && phase !== 'film'}
      words={title}
      key={title}
      back={back}
      once
      ownsCamera={!seeing && !waiting && phase !== 'film'}
      finish={seeing ? begin : undefined}
      top={
        picture && (
          <Above is={sharing || !ready || seeing ? 'small' : 'down'}>
            {!sharing && (
              <div className="pic">
                <Shown picture={picture} />
                <em>You</em>
              </div>
            )}
            <Movement turn={turn} reads={!ready && !waiting} />
            <button className="shut" onClick={type} aria-label="Close the camera">
              <X aria-hidden />
            </button>
          </Above>
        )
      }
    >
      {children}
      {tip && <p role="status">{tip}</p>}
      <Actions>
        {help === 'two' && (
          <>
            <button className="fm-go" onClick={() => turn.pick('left')}>
              The left one
            </button>
            <button className="fm-or" onClick={() => turn.pick('right')}>
              The right one
            </button>
          </>
        )}
        {ready && !introducing && help !== 'two' && (
          <button className="fm-go" onClick={turn.done}>
            Done
          </button>
        )}
        {ready && introducing && now.framed && help !== 'two' && (
          <button className="fm-go" onClick={begin}>
            I’m ready
          </button>
        )}
        <button className="fm-or" onClick={type}>
          Type instead
        </button>
      </Actions>
    </Stage>
  )
}
