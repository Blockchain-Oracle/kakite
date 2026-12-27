'use client'

import { useEffect, useState } from 'react'
import type { Language } from '@app/core/i18n'
import { macSigningWords, macWords } from '@app/core/i18n/mac'
import { sendingWords } from '@app/core/i18n/sending'
import type { Target } from '@app/core/mac/contract'
import type { Line } from '@app/core/videos/lines'
import type { OutgoingNow } from '@app/core/videos/outgoing'
import type { FilmingNow } from '@app/ui/hooks/use-filming'
import { FilmBody, SendBody } from '@app/ui/panel/film-bodies'

const nothing = () => {}
const line = (id: string, from: number, to: number, text: string, other?: string): Line => ({ id, from, to, text, ...(other && { other: { text: other, ids: [id] } }) })
const ONE = [line('1', 0.2, 3.4, 'I can come on Thursday at three.')]
const MANY = [
  line('1', 0.3, 1.2, 'Hi Mum, I’ve got news.'),
  line('2', 1.3, 2.1, 'We found a flat near the park.', 'We found a flat near the market.'),
  line('3', 2.2, 2.9, 'It has two rooms and a small garden.'),
  line('4', 3, 3.5, 'Come and see it on Sunday.'),
]
const file = (size: number) => Object.defineProperty(new File([], 'Signed message.mp4', { type: 'video/mp4' }), 'size', { value: size })
const SENDS: Record<string, Partial<OutgoingNow> & { note?: 'nothing' | 'used'; isLong?: boolean; nudge?: boolean; isPending?: boolean }> = {
  send: { lines: ONE, made: file(410_000) },
  'send-bare': { lines: ONE, hasWords: false, made: file(390_000) },
  'send-long': { lines: MANY, made: file(27_400_000), isLong: true },
  'send-reading': { lines: MANY.slice(0, 2), isReading: true, isLong: true },
  'send-waiting': { lines: ONE, making: 0.4, isPending: true },
  'send-moved': { lines: ONE, made: file(410_000), nudge: true },
  'send-nothing': { lines: [], hasWords: false, made: file(5_200_000), note: 'nothing', isLong: true },
  'send-broken': { lines: ONE, isBroken: true },
}

/** What hangs in the panel while a video is filmed or on its way. */
export function PanelFilmShot({ state, language, target, signCaps }: { state: string; language: Language; target: Target; signCaps: string }) {
  const [film, setFilm] = useState<Blob>()
  const [stream, setStream] = useState<MediaStream>()
  const [now, setNow] = useState(0)
  const mac = macWords(language)
  const words = macSigningWords(language, 'Alt+Space')
  const sending = sendingWords(language)
  useEffect(() => {
    const video = Object.assign(document.createElement('video'), { muted: true, loop: true, src: '/samples/thursday.mp4' })
    void fetch('/samples/thursday.mp4').then(async (answer) => setFilm(await answer.blob()))
    void video.play().then(() => {
      setStream((video as HTMLVideoElement & { captureStream: () => MediaStream }).captureStream())
      setNow(Date.now())
    })
    return () => video.pause()
  }, [])
  if (state.startsWith('film-')) {
    const step = state.slice(5)
    const at = step === 'trouble' ? { step: 'trouble' as const, trouble: 'camera-none' as const } : step === 'facts' || step === 'opening' ? { step: step as 'facts' | 'opening' } : stream ? { step: step as 'ready' | 'filming', stream, endsAt: step === 'filming' ? now + 257_000 : undefined } : { step: 'opening' as const }
    return <FilmBody filming={{ now: at, ask: nothing, open: nothing, start: nothing, finish: nothing, cancel: nothing } satisfies FilmingNow} language={language} words={words} mac={mac} signCaps={signCaps} onAgree={nothing} />
  }
  const { note, isLong, nudge, isPending = false, ...shown } = SENDS[state] ?? {}
  return (
    <SendBody
      now={{ film, shape: film && { seconds: 3.63, wide: 640, high: 480 }, lines: [], hasWords: true, isReading: false, isBroken: false, ...shown } as OutgoingNow}
      note={note && sending[note]}
      isPending={isPending}
      nudge={nudge ? mac.panel.moved('Notes') : undefined}
      isCopied={false}
      language={language}
      mac={mac}
      target={target}
      signCaps={signCaps}
      back={{ name: isLong ? sending.filmAgain : sending.back, go: nothing }}
      onChange={nothing}
      onTake={nothing}
      onWords={nothing}
      onAgain={nothing}
      onPut={nothing}
      onCopy={nothing}
      onShare={nothing}
    />
  )
}
