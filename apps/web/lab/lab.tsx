'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { getLivePass } from '@app/core/signing/api'
import { prepareLiveCall } from '@app/core/signing/live-call'
import { avatarTurn } from './avatar'
import { twoTurns } from './open-line'
import { sentenceFor } from './problems'
import { type Source, type TurnResult, cameraSource, clipSource, liveTurn, orCancelled, recordedTurn } from './turn'

const tools = { clipSource, cameraSource, liveTurn, recordedTurn, getLivePass, avatarTurn, twoTurns, prepareLiveCall }
declare global {
  interface Window {
    lab?: typeof tools
  }
}

const CAMERA = 'camera'
type Step = 'idle' | 'camera' | 'connecting' | 'signing' | 'finishing' | 'reading' | 'done'
type Reading = { text: string; ms?: number }

function noteFor(step: Step, clip: boolean, problem: boolean) {
  if (step === 'camera') return 'Waiting for your camera. Allow it if your browser asks.'
  if (step === 'connecting') return clip ? 'Connecting…' : 'Connecting. Don’t sign yet.'
  if (step === 'signing') return clip ? 'The clip is playing.' : 'Sign now. Press Stop when you’re finished.'
  if (step === 'finishing') return 'Stopped. Waiting for the final words…'
  if (step === 'reading') return 'Reading the recording. This takes up to a minute.'
  if (step === 'done' && !problem) return 'Done. Press Start to go again.'
  return problem ? '' : 'Choose a clip or your camera, then press Start.'
}

const inSeconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`
const watchLine = (changed: () => void) => {
  addEventListener('online', changed)
  addEventListener('offline', changed)
  return () => {
    removeEventListener('online', changed)
    removeEventListener('offline', changed)
  }
}

export function Lab() {
  const [clips, setClips] = useState<string[]>([])
  const [chosen, setChosen] = useState(CAMERA)
  const [step, setStep] = useState<Step>('idle')
  const [draft, setDraft] = useState<{ text: string; first: number; last: number }>()
  const [final, setFinal] = useState<Reading>()
  const [recording, setRecording] = useState<Reading>()
  const [turn, setTurn] = useState<TurnResult>()
  const [problem, setProblem] = useState('')
  const online = useSyncExternalStore(watchLine, () => navigator.onLine, () => true)
  const stop = useRef<() => void>(() => {})
  const preview = useRef<HTMLVideoElement>(null)
  const busy = step !== 'idle' && step !== 'done'
  const clip = chosen !== CAMERA

  useEffect(() => {
    window.lab = tools
    void fetch('/api/lab/clips/all').then(async (response) => setClips(await response.json()))
  }, [])

  const run = async () => {
    const stopped = Promise.withResolvers<void>()
    const cancel = new AbortController()
    let signing = 0
    // While signing, Stop ends the turn. Before and after that, it calls the whole thing off.
    stop.current = () => (signing > 0 && !cancel.signal.aborted ? stopped.resolve() : cancel.abort())
    setStep(clip ? 'connecting' : 'camera')
    setDraft(undefined)
    setFinal(undefined)
    setRecording(undefined)
    setTurn(undefined)
    setProblem('')
    let source: Source | undefined
    try {
      const opening = clip ? clipSource(`/api/lab/clips/${chosen}`, stopped.promise) : cameraSource(stopped.promise)
      // If the camera opens after Stop, it must not stay on.
      void opening.then((late) => cancel.signal.aborted && late.close(), () => {})
      source = await orCancelled(opening, cancel.signal)
      if (preview.current) preview.current.srcObject = new MediaStream([source.camera])
      setStep('connecting')
      const result = await liveTurn(source, {
        signal: cancel.signal,
        onSignNow: () => {
          signing = performance.now()
          setStep('signing')
        },
        onStopped: () => {
          stop.current = () => cancel.abort()
          setStep('finishing')
        },
        onDraft: (text) => {
          const at = performance.now() - signing
          setDraft((before) => ({ text, first: before?.first ?? at, last: at }))
        },
      })
      if (cancel.signal.aborted) return
      setTurn(result)
      const { final: ended = 0, 'stop-sent': asked = 0 } = result.marks
      const failure = result.live?.text.trim() === '' ? 'nothing-seen' : result.failure
      if (result.live?.text.trim()) setFinal({ text: result.live.text, ms: ended - asked })
      if (failure === 'lost') setProblem('The connection dropped. Still reading the recording.')
      else if (failure) {
        setProblem(sentenceFor(failure))
        return
      }
      if (!result.recording) return
      setStep('reading')
      const again = await recordedTurn(result.recording, { signal: cancel.signal })
      if (again.words.text.trim()) setRecording({ text: again.words.text, ms: again.ms })
      else setProblem(sentenceFor('nothing-seen'))
    } catch (error) {
      if (!cancel.signal.aborted) setProblem(sentenceFor(error))
    } finally {
      source?.close()
      if (preview.current) preview.current.srcObject = null
      setStep(cancel.signal.aborted ? 'idle' : 'done')
    }
  }

  const trouble = problem || (online || busy ? '' : sentenceFor('offline'))
  const waiting: Partial<Record<Step, string>> = { finishing: 'Final', reading: 'Recording' }
  const rows = [
    { name: 'Draft', text: draft?.text, time: draft && `First words ${inSeconds(draft.first)}, these ${inSeconds(draft.last)}` },
    { name: 'Final', text: final?.text, time: final?.ms && `${inSeconds(final.ms)} after ${clip ? 'the clip ended' : 'Stop'}` },
    { name: 'Recording', text: recording?.text, time: recording?.ms && `${inSeconds(recording.ms)} to send and read` },
  ]
  const { frames, fps, width, height, lost, ...line } = turn?.sent ?? {}

  return (
    <main className="mx-auto grid max-w-2xl gap-6 p-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold">Signing lab</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">On this computer only. Never on the live site.</p>
      </header>
      <div className="grid gap-6 sm:grid-cols-[1fr_12rem]">
        <div className="grid content-start gap-4">
          <label className="grid gap-1">
            What to read
            <span className="relative grid">
              <select
                className="min-h-11 w-full appearance-none rounded border border-neutral-500 bg-transparent pr-10 pl-3 disabled:opacity-50 dark:bg-neutral-950"
                value={chosen}
                disabled={busy}
                onChange={(event) => setChosen(event.target.value)}
              >
                <option value={CAMERA}>My camera</option>
                {clips.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              <span aria-hidden className="pointer-events-none absolute inset-y-0 right-4 grid place-items-center">
                ▾
              </span>
            </span>
          </label>
          <div className="grid justify-items-start gap-2">
            {busy ? (
              <button
                type="button"
                className="min-h-11 rounded border border-current px-5 font-medium"
                onClick={() => stop.current()}
              >
                {step === 'signing' ? 'Stop' : 'Cancel'}
              </button>
            ) : (
              <button
                type="button"
                className="min-h-11 rounded bg-neutral-950 px-5 font-medium text-white disabled:opacity-50 dark:bg-neutral-50 dark:text-neutral-950"
                disabled={!online}
                onClick={run}
              >
                Start
              </button>
            )}
            <output className="min-h-6">{noteFor(step, clip, Boolean(trouble))}</output>
          </div>
        </div>
        <video
          ref={preview}
          muted
          autoPlay
          playsInline
          aria-label="What Sign-Speak sees"
          className={`aspect-4/3 w-48 rounded bg-neutral-200 dark:bg-neutral-800 ${clip ? '' : '-scale-x-100'}`}
        />
      </div>
      {trouble && (
        <p role="alert" className="border-l-4 border-red-700 pl-3 font-medium text-red-800 dark:border-red-400 dark:text-red-300">
          {trouble}
        </p>
      )}
      <dl className="grid divide-y divide-neutral-300 border-y border-neutral-300 dark:divide-neutral-700 dark:border-neutral-700">
        {rows.map(({ name, text, time }) => (
          <div key={name} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr]">
            <dt>
              <span className="font-semibold">{name}</span>
              {time && <span className="block text-sm text-neutral-600 dark:text-neutral-400">{time}</span>}
            </dt>
            <dd className={text ? 'text-lg' : 'text-neutral-600 dark:text-neutral-400'}>
              {text ?? (waiting[step] === name ? 'Reading…' : 'Nothing yet')}
            </dd>
          </div>
        ))}
      </dl>
      {turn && (
        <details>
          <summary className="cursor-pointer py-2.5 font-medium">Every time, in milliseconds</summary>
          <pre className="font-mono text-sm break-words whitespace-pre-wrap">
            {Object.entries(turn.marks).map(([name, ms]) => `${name}: ${ms}`).join('\n')}
          </pre>
          <p className="mt-3 text-sm">
            Sent {frames} pictures at {fps} a second, {width}x{height}, {lost ?? 0} packets lost, {line.roundTripMs} ms round
            trip, {line.path}.
          </p>
        </details>
      )}
    </main>
  )
}
