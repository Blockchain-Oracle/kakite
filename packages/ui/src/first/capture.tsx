import { asFault } from '@kakite/core/faults'
import { newTurn, type Turn } from '@kakite/core/signing/turn'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { waysNow, whenLeft } from '../data/me.ts'
import { cameraNow, isUsedUp, lineServer, lookAtLeft, readFilm, useCamera, useLeft } from '../data/signing.ts'
import { device } from '../data/this-device.ts'
import { Shown } from '../frame/signing.tsx'
import { useTakesCamera } from '../frame/waves.ts'
import { whenAgain } from '../parts/when.ts'
import { prompts } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'

type CaptureProps = {
  back: () => void
  type: () => void
  result: (text: string) => void
  first?: boolean
  prompt?: string
  children?: ReactNode
}

export function Capture(props: CaptureProps) {
  const [attempt, retry] = useState(0)
  const { yes } = useCamera()
  const left = useLeft()
  const unavailable = !yes || isUsedUp(left)
  if (unavailable) return <Stage words={prompts.type} back={props.back}>
    <p>{!yes ? 'The camera is off.' : left?.until ? 'No more signing until ' + whenAgain(left.until) + '.' : 'No more signing for now.'}</p>
    <Actions><button className="fm-go" onClick={props.type}>Type instead</button></Actions>
  </Stage>
  return <Attempt key={attempt} {...props} retry={() => retry(n => n + 1)} />
}

// No Library, job dispatcher or offline recording queue in a practice turn.
// Closing it invalidates pending results, even if the provider finishes later.
async function finishFilm(turn: Turn, client: QueryClient, gone: AbortSignal) {
  const parts = await turn.rest()
  const words: string[] = []
  for (const part of parts) {
    if (gone.aborted || !cameraNow().yes) return
    words.push(typeof part === 'string' ? part : await readFilm(client, part, { careful: false, gone }))
  }
  return words.join(' ').trim()
}

function Attempt({ back, type, retry, result, first, prompt, children }: CaptureProps & { retry: () => void }) {
  const client = useQueryClient()
  useTakesCamera()
  const [introducing, introduce] = useState(Boolean(first))
  const [{ turn, started }] = useState(() => {
    let watching = Boolean(first)
    const { id, hand } = cameraNow()
    const practice = newTurn({ server: lineServer(client), signer: waysNow(client).signer, camera: id, hand, waits: true, isWatching: () => watching })
    return { turn: practice, started: () => { watching = false } }
  })
  const now = useSyncExternalStore(turn.listen, () => turn.now)
  const [problem, show] = useState('')
  const active = useRef(false)
  const reading = useRef<AbortController | undefined>(undefined)
  const given = useEffectEvent((words: string) => {
    if (!active.current || !cameraNow().yes) return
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
    const stop = () => { active.current = false; reading.current?.abort(); turn.close() }
    const off = whenLeft(() => { stop(); cancel() })
    const hide = () => { if (document.hidden) { stop(); cancel() } }
    document.addEventListener('visibilitychange', hide)
    document.addEventListener('keydown', escape)
    // Strict Mode may discard the first mount before any device should open.
    let live = true
    queueMicrotask(() => { if (live && active.current && !document.hidden) turn.begin() })
    return () => {
      live = false
      off()
      document.removeEventListener('visibilitychange', hide)
      document.removeEventListener('keydown', escape)
      stop()
      void lookAtLeft(client)
    }
  }, [client, turn])
  const { phase, fault, picture, help } = now
  useEffect(() => {
    if (phase === 'read') { queueMicrotask(() => given(turn.now.words)); return }
    if (phase !== 'film' || fault) return
    if (!active.current) return
    const transfer = new AbortController()
    reading.current = transfer
    void finishFilm(turn, client, transfer.signal).then(text => {
      if (!transfer.signal.aborted && text !== undefined) given(text)
    }, error => { if (!transfer.signal.aborted) show(asFault(error).says) })
    return () => { transfer.abort(); reading.current = undefined }
  }, [phase, fault, turn, client])

  const failure = problem || fault?.says || (phase === 'nothing' || phase === 'failed' || phase === 'stopped' ? 'I didn’t catch that. Please try again.' : '')
  if (failure) return <Stage words={prompts.type} back={back}>
    <p role="status">{failure}</p>
    <Actions><button className="fm-go" onClick={type}>Type instead</button><button className="fm-or" onClick={retry}>Try again</button>
      {device().openCameraSwitch && <button className="fm-quiet" onClick={device().openCameraSwitch}>Camera settings</button>}</Actions>
  </Stage>
  const ready = phase === 'watching'
  const seeing = ready && introducing
  const waiting = phase === 'opening'
  const begin = () => { started(); introduce(false) }
  const title = waiting ? prompts.allow : seeing ? prompts.see : phase === 'film' ? prompts.wait : ready ? (prompt ?? prompts.sign) : 'Reading your signs…'
  const tip = help === 'dark' ? 'Turn on a light.' : help === 'no-hands' ? 'A little further back.' : help === 'two' ? 'Which one are you?' :
    now.busy ? 'Many people are signing. I’ll read your video when you finish.' : now.weak ? 'Slow internet.' : now.blind ? 'Press Done when you finish.' : ''
  return <Stage page={Boolean(children)} words={title} key={title} back={back} once ownsCamera={!seeing && !waiting && phase !== 'film'}
    finish={seeing ? begin : undefined} top={picture && <div className="first-camera" data-small={!ready || seeing}>
      <Shown picture={picture} /><span>You</span><Movement turn={turn} />
    </div>}>
    {children}
    {tip && <p role="status">{tip}</p>}
    <Actions>
      {help === 'two' && <><button className="fm-go" onClick={() => turn.pick('left')}>The left one</button>
        <button className="fm-or" onClick={() => turn.pick('right')}>The right one</button></>}
      {ready && !seeing && help !== 'two' && <button className="fm-go" onClick={turn.done}>Done</button>}
      {seeing && <button className="fm-go" onClick={begin}>I’m ready</button>}
      <button className="fm-or" onClick={type}>Type instead</button>
    </Actions>
  </Stage>
}

const samples = 26
const fullSpeed = 3
function Movement({ turn }: { turn: Turn }) {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    let frame: number
    function draw() {
      const levels = turn.moves.slice(-samples)
      let line = 'M0 13'
      for (let i = 0; i < samples; i++) {
        const level = Math.min(1, (levels[i - samples + levels.length] ?? 0) / fullSpeed)
        line += ' L' + (i + 1) + ' ' + (13 + (i % 2 ? 1 : -1) * level * 11)
      }
      path.current?.setAttribute('d', line)
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [turn])
  return <svg viewBox={'0 0 ' + samples + ' 26'} preserveAspectRatio="none" aria-hidden><path ref={path} vectorEffect="non-scaling-stroke" /></svg>
}
