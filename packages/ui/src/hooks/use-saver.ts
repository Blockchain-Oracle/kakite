import { useRef, useState } from 'react'
import { type Line, asSrt, asText, asVtt } from '@app/core/videos/lines'
import { SHARES_UP_TO_BYTES, saveWithEnglish } from '@app/core/videos/save'
import type { Video } from '@app/core/videos/store'
import { useDevice } from '../frame/device'
import { filmLook } from './use-outgoing'

type Saving = { step: 'idle' | 'failed' } | { step: 'making'; part: number } | { step: 'made'; file: File; of: readonly Line[]; isSaved: boolean }
export type CaptionKind = 'srt' | 'vtt' | 'txt'

const CAPTIONS: Record<CaptionKind, { type: string; write: (lines: readonly Line[]) => string }> = {
  srt: { type: 'application/x-subrip', write: asSrt },
  vtt: { type: 'text/vtt', write: asVtt },
  txt: { type: 'text/plain', write: asText },
}

const nameOf = (video: Video) => video.name.replace(/\.[a-z0-9]{2,4}$/i, '').replaceAll(/[/\\:]/g, '-')

/** This browser can hand it to another app: every phone, and most computers by now. */
export const canSend = (file: File) => file.size <= SHARES_UP_TO_BYTES && Boolean(navigator.canShare?.({ files: [file] }))

export const sendsFirst = (file: File) => matchMedia('(pointer: coarse)').matches && canSend(file)

/** Lines as they are inside the part that was picked, counted from its start. */
const linesIn = ({ lines, range }: Video) =>
  lines.filter(({ from, to }) => to > range.from && from < range.to).map((line) => ({ ...line, from: Math.max(0, line.from - range.from), to: Math.min(range.to, line.to) - range.from }))

/** Makes the film with its English under it. After a change it has to be made again. */
export function useSaver(video: Video | undefined, film: Blob | undefined, suffix: string) {
  const device = useDevice()
  const [saving, setSaving] = useState<Saving>({ step: 'idle' })
  const job = useRef<AbortController>(null)
  const now: Saving = saving.step === 'made' && saving.of !== video?.lines ? { step: 'idle' } : saving

  const keep = async (made: { step: 'made'; file: File; of: readonly Line[] }) => {
    const isSaved = await device.saveFile(made.file)
    setSaving((latest) => (latest.step === 'made' && latest.file === made.file ? { ...made, isSaved } : latest))
  }
  const make = async () => {
    if (!video || !film) return
    const mine = new AbortController()
    job.current = mine
    setSaving({ step: 'making', part: 0 })
    try {
      const made = await saveWithEnglish({
        film,
        shape: video.film,
        range: video.range,
        lines: video.lines,
        look: filmLook(),
        signal: mine.signal,
        onProgress: (part) => !mine.signal.aborted && setSaving({ step: 'making', part }),
      })
      if (mine.signal.aborted) return
      const file = new File([made], `${nameOf(video)} (${suffix}).mp4`, { type: 'video/mp4' })
      const done = { step: 'made', file, of: video.lines } as const
      setSaving({ ...done, isSaved: false })
      // On a phone it goes to another app, and that needs a press of its own. On a computer it's a file right away.
      if (!sendsFirst(file)) await keep(done)
    } catch {
      if (!mine.signal.aborted) setSaving({ step: 'failed' })
    }
  }
  return {
    now,
    make: () => void make(),
    cancel: () => {
      job.current?.abort()
      setSaving({ step: 'idle' })
    },
    send: () => now.step === 'made' && void navigator.share({ files: [now.file] }).catch(() => {}), // They closed the sheet.
    keep: () => now.step === 'made' && void keep(now),
    captions: (kind: CaptionKind) => {
      if (!video) return
      const { type, write } = CAPTIONS[kind]
      void device.saveFile(new File([write(linesIn(video))], `${nameOf(video)}.${kind}`, { type }))
    },
  }
}

export type Saver = ReturnType<typeof useSaver>
