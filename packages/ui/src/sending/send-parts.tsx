'use client'

import { type DragEvent, useEffect, useState } from 'react'
import { FITS_EMAIL_BYTES } from '@app/core/constants/videos'
import type { Language } from '@app/core/i18n'
import { type SendingWords, sendingWords } from '@app/core/i18n/sending'
import { videoWords } from '@app/core/i18n/videos'
import { type Line, lineAt } from '@app/core/videos/lines'
import type { OutgoingNow } from '@app/core/videos/outgoing'
import { TextButton } from '../components/button'
import { Switch } from '../components/switch'
import { useDevice } from '../frame/device'
import { FilmCard } from '../videos/film-card'
import type { Player } from '../videos/player'

/** The words that stand under it this moment. */
function useNow(player: Player, lines: readonly Line[]) {
  const [id, setId] = useState<string>()
  useEffect(() => player.listen((at) => setId(lineAt(lines, at)?.id)), [player, lines])
  return id
}

type SendPictureProps = { now: OutgoingNow; player: Player; language: Language }

/** Exactly what the other person gets. Once it's a file, the picture is what you pick up. */
export function SendPicture({ now: { film, shape, lines, hasWords, made }, player, language }: SendPictureProps) {
  const { films } = useDevice()
  const id = useNow(player, lines)
  const [address, setAddress] = useState<string>()
  useEffect(() => {
    if (!made || films) return
    const url = URL.createObjectURL(made)
    const show = requestAnimationFrame(() => setAddress(url))
    return () => {
      cancelAnimationFrame(show)
      setAddress(undefined)
      URL.revokeObjectURL(url)
    }
  }, [made, films])

  // It's signed once as soon as it stands there, so they see what they're sending without pressing anything.
  const isThere = film !== undefined && shape !== undefined
  useEffect(() => {
    if (isThere && !matchMedia('(prefers-reduced-motion: reduce)').matches) player.play()
  }, [isThere, player])

  const pickUp = (event: DragEvent) => {
    if (!made) return event.preventDefault()
    if (films) {
      // From here on macOS carries it, into any app.
      event.preventDefault()
      return films.drag()
    }
    if (!address) return
    event.dataTransfer.effectAllowed = 'copy'
    event.dataTransfer.setData('DownloadURL', `video/mp4:${made.name}:${address}`)
  }
  if (!film || !shape) return <div className="video-room studio animate-pulse motion-reduce:animate-none" />
  return (
    <div draggable={made !== undefined} onDragStart={pickUp} className="send-picture" data-ready={made !== undefined}>
      <FilmCard film={film} shape={shape} player={player} text={lines.find((line) => line.id === id)?.text ?? (id === undefined && lines.length === 1 ? lines[0]?.text : undefined)} isEmpty={false} isBare={!hasWords} words={videoWords(language)} />
    </div>
  )
}

type SendWordsProps = {
  now: OutgoingNow
  player: Player
  language: Language
  /** What came of reading a longer one, when it needs saying. */
  note?: string
  onChange: (id: string, text: string) => void
  onWords: (isOn: boolean) => void
  /** Takes what the second reader saw, in place of a line. */
  onTake?: (id: string) => void
  onAgain: () => void
}

/** The words, to put right where they stand, and whether they go along at all. */
export function SendWords({ now, player, language, note, onChange, onWords, onTake, onAgain }: SendWordsProps) {
  const words = sendingWords(language)
  const { lines, hasWords, isReading } = now
  const id = useNow(player, lines)
  return (
    <>
      {isReading && <output className="mt-2 mb-1 block animate-pulse text-body text-ink-quiet first:mt-0 motion-reduce:animate-none">{words.reading}</output>}
      {note && <output className="mt-2 block text-body text-pretty first:mt-0">{note}</output>}
      {hasWords && lines.length > 0 && (
        <ul aria-label={words.line} className="send-lines mt-3 grid gap-1 px-2 -mx-2 first:mt-0">
          {lines.map((line) => (
            <li key={line.id}>
              <textarea
                lang="en"
                aria-label={words.line}
                value={line.text}
                onFocus={() => player.goTo(line.from + 0.01)}
                onChange={(event) => onChange(line.id, event.target.value)}
                className={`-mx-2 block field-sizing-content w-[calc(100%+1rem)] resize-none rounded-field px-2 py-1.5 text-reading font-medium outline-offset-0 transition-colors hover:bg-blush focus:bg-blush ${line.id === id && lines.length > 1 ? 'bg-studio' : ''}`}
              />
              {line.other && onTake && (
                <button type="button" onClick={() => onTake(line.id)} className="mt-1 cursor-pointer rounded-field bg-blush px-3 py-2 text-left text-body hover:bg-studio">
                  {words.or} <span className="font-semibold underline underline-offset-4">{line.other.text}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {(lines.length > 0 || isReading) && (
        <div className="mt-4 first:mt-0">
          <Switch isOn={hasWords} onChange={onWords}>
            {words.words}
          </Switch>
          <p className="pl-15 text-small text-pretty text-ink-quiet">{words.without}</p>
        </div>
      )}
      <HowBig now={now} language={language} words={words} onAgain={onAgain} />
    </>
  )
}

/** How big it is, before they find out somewhere else that it doesn't fit. */
function HowBig({ now: { made, making, isBroken }, language, words, onAgain }: { now: OutgoingNow; language: Language; words: SendingWords; onAgain: () => void }) {
  if (isBroken)
    return (
      <p role="alert" className="words-and-links mt-4 text-body">
        <span>{words.failed}</span> <TextButton onClick={onAgain}>{words.again}</TextButton>
      </p>
    )
  const mb = made && new Intl.NumberFormat(language, { maximumFractionDigits: made.size < 10_000_000 ? 1 : 0 }).format(Math.max(0.1, made.size / 1_000_000))
  return (
    <p className="mt-4 min-h-[2lh] text-body text-pretty text-ink-quiet tabular-nums">
      {!made && making !== undefined && words.making(making)}
      {mb && (
        <>
          <output>{words.size(mb, (made?.size ?? 0) <= FITS_EMAIL_BYTES)}</output> <span className="pointer-coarse:hidden">{words.drag}</span>
        </>
      )}
    </p>
  )
}
