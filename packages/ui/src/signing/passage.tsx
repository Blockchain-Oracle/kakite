'use client'

import { FolderOpen, Upload } from 'lucide-react'
import { type CSSProperties, useEffect, useRef } from 'react'
import { SHORTEST_PASSAGE_S, type Passage, drawStrip } from '@app/core/signing/passage'
import type { SigningWords } from '@app/core/i18n/signing'
import { Button, TextButton } from '../components/button'
import { useFilm } from '../hooks/use-film'
import type { PassagePicker } from '../hooks/use-passage'
import { FactList } from './notices'
import { WHOLE_PICTURE } from './you'

type Picked = Extract<NonNullable<PassagePicker['now']>, { file: File }>

const PICTURES = 12
const PICTURE = { width: 96, height: 72 }

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`

/** Their video in the room, playing only the passage. While an end is dragged, it holds the picture at that end. */
export function PassagePicture({ picked: { file, film, passage, moved }, words }: { picked: Picked; words: SigningWords }) {
  const player = useFilm({ clip: file, part: { ...passage, moved } })
  return <video ref={player} aria-label={words.you.clip} muted playsInline loop style={{ '--shape': film.wide / film.high } as CSSProperties} className={WHOLE_PICTURE} />
}

/** The whole video as a strip of small pictures, with a handle at each end of the passage. */
export function PassageStrip({ picked: { file, film, passage }, words, onMove }: { picked: Picked; words: SigningWords; onMove: PassagePicker['move'] }) {
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const stop = new AbortController()
    if (strip.current) drawStrip(file, [...strip.current.querySelectorAll('canvas')], stop.signal).catch(() => {}) // Without pictures the handles still work.
    return () => stop.abort()
  }, [file])

  const share = (seconds: number) => `${(seconds / film.seconds) * 100}%`
  const end = (which: keyof Passage, name: string, className: string) => (
    <input
      type="range"
      min={0}
      max={film.seconds}
      step={0.1}
      value={passage[which]}
      aria-label={name}
      aria-valuetext={clock(passage[which])}
      onChange={(event) => onMove(which, event.target.valueAsNumber)}
      className={`strip-end ${className}`}
    />
  )
  return (
    <div className="relative h-16 w-full min-w-0 px-6">
      <div ref={strip} className="relative flex size-full overflow-clip bg-ink">
        {Array.from({ length: PICTURES }, (_, i) => (
          <canvas key={i} width={PICTURE.width} height={PICTURE.height} aria-hidden className="h-full min-w-0 flex-1 object-cover" />
        ))}
        <span aria-hidden className="absolute inset-y-0 left-0 bg-white/72" style={{ width: share(passage.from) }} />
        <span aria-hidden className="absolute inset-y-0 right-0 bg-white/72" style={{ width: share(film.seconds - passage.to) }} />
        <span aria-hidden className="absolute inset-y-0 border-y-4 border-ink" style={{ left: share(passage.from), right: share(film.seconds - passage.to) }} />
      </div>
      {film.seconds > SHORTEST_PASSAGE_S && (
        <>
          {end('from', words.file.start, 'left-0')}
          {end('to', words.file.end, 'right-0')}
        </>
      )}
    </div>
  )
}

type PanelProps = { picker: PassagePicker; words: SigningWords; hasReadFacts: boolean; onChoose: () => void; onRead: () => void }

/** What the sheet says while a video is being picked. */
export function PassagePanel({ picker: { now, close }, words, hasReadFacts, onChoose, onRead }: PanelProps) {
  const { file } = words
  if (!now) return null
  if (now.step === 'opening' || now.step === 'cutting')
    return (
      <div className="grid grow content-center justify-items-start gap-3">
        <output className="animate-pulse text-title font-semibold text-balance motion-reduce:animate-none">{now.step === 'opening' ? file.opening : file.cutting}</output>
        <TextButton onClick={close} className="-ml-2">
          {words.cancel}
        </TextButton>
      </div>
    )
  if (now.step === 'pick')
    return (
      <>
        <h2 className="text-title font-semibold text-balance">{file.title}</h2>
        <p className="mt-3 text-reading text-pretty text-ink-quiet">{file.body}</p>
        <output className="mt-6 block text-card font-semibold tabular-nums">{file.length(Math.round(now.passage.to - now.passage.from))}</output>
        <p className="mt-1 mb-6 text-body text-pretty text-ink-quiet">{file.leaves}</p>
        {!hasReadFacts && <FactList words={words} />}
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-3 pt-6 max-lg:keys-at-foot max-lg:pt-3">
          <Button look="primary" onClick={onRead} className="min-h-14">
            {file.read}
          </Button>
          <TextButton onClick={onChoose}>{file.other}</TextButton>
          <TextButton onClick={close}>{words.cancel}</TextButton>
        </div>
      </>
    )
  const isBroken = now.step === 'broken'
  return (
    <div className="grid grow content-center justify-items-start gap-3" role={isBroken ? 'alert' : undefined}>
      <h2 className="text-title font-semibold text-balance">{isBroken ? file.broken.what : file.choose}</h2>
      <p className="text-lead text-pretty text-ink-quiet">{isBroken ? file.broken.fix : file.leaves}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button look="primary" onClick={onChoose} className="min-h-14">
          <FolderOpen aria-hidden className="size-5" /> {isBroken ? file.other : file.choose}
        </Button>
        <TextButton onClick={close}>{words.cancel}</TextButton>
      </div>
    </div>
  )
}

export const DropHere = ({ name }: { name: string }) => (
  <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-studio/90">
    <p className="mx-4 flex animate-arrive items-center gap-3 rounded-panel bg-white px-7 py-4 text-card font-semibold text-balance shadow-float">
      <Upload aria-hidden className="size-6 text-accent" /> {name}
    </p>
  </div>
)
