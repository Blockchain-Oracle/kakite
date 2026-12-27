'use client'

import { Trash2 } from 'lucide-react'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { LOOKS_PER_SECOND } from '@app/core/constants/videos'
import type { VideoWords } from '@app/core/i18n/videos'
import { markFacts } from '@app/core/signing/marks'
import type { DeskNow } from '@app/core/videos/desk'
import { type Line, moveLine, readingTime } from '@app/core/videos/lines'
import { type Stills, createStills } from '@app/core/videos/stills'
import type { Part, Video } from '@app/core/videos/store'
import { TextButton } from '../components/button'
import { LINE } from '../signing/hand-line'
import { clock, handPath } from './film-strip'
import type { Player } from './player'

/** Any later into a line and its sign is over. */
const STILL_AT = 0.45

export type LineAct = {
  lines: (lines: Line[]) => void
  readAgain: (part: string) => void
  readLine: (id: string) => void
  takeOther: (id: string) => void
}

type LineListProps = {
  film: Blob
  video: Video
  player: Player
  nowId?: string
  again?: DeskNow['again']
  canAdd: boolean
  words: VideoWords
  act: LineAct
}

/** Every line beside the moment it was signed. Parts that aren't read yet stand in their place, as the line their hands drew. */
export function LineList({ film, video, player, nowId, again, canAdd, words, act }: LineListProps) {
  const onLines = act.lines
  const [openId, setOpenId] = useState<string>()
  const [removed, setRemoved] = useState<Line>()
  const [stills, setStills] = useState<Stills>()
  const list = useRef<HTMLOListElement>(null)
  const { lines, parts, hands } = video

  useEffect(() => {
    const made = createStills(film)
    // oxlint-disable-next-line react-hooks-js/set-state-in-effect -- the pictures belong to this film, and are closed with it
    setStills(made)
    return () => made.close()
  }, [film])

  // While it plays, the line being signed stays in sight.
  useEffect(() => {
    if (nowId && player.isPlaying()) list.current?.querySelector(`[data-id="${CSS.escape(nowId)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [nowId, player])

  const rows = useMemo(() => {
    const unread = parts.filter(({ state, id }) => state !== 'read' || !lines.some((line) => line.id.startsWith(id)))
    return [...lines.map((line) => ({ from: line.from, line })), ...unread.map((part) => ({ from: part.from, part }))].toSorted((one, other) => one.from - other.from)
  }, [lines, parts])

  const change = (id: string, next: Partial<Line>) => onLines(lines.map((line) => (line.id === id ? { ...line, ...next } : line)))
  const add = () => {
    const from = player.at()
    const next = lines.find((line) => line.from > from)
    const line = { id: crypto.randomUUID(), from, to: Math.min(next?.from ?? video.film.seconds, from + readingTime('')), text: '' }
    onLines([...lines, line].toSorted((one, other) => one.from - other.from))
    setOpenId(line.id)
  }

  return (
    <>
      {removed && (
        <p className="flex items-center gap-1 text-body">
          <output>{words.lines.removed}</output>
          <TextButton
            onClick={() => {
              onLines([...lines, removed].toSorted((one, other) => one.from - other.from))
              setRemoved(undefined)
            }}
          >
            {words.lines.undo}
          </TextButton>
        </p>
      )}
      <ol ref={list} aria-label={words.lines.title} className="-mx-2 grid gap-1">
        {rows.map((row) =>
          'line' in row ? (
            <LineRow
              key={row.line.id}
              line={row.line}
              stills={stills}
              isNow={row.line.id === nowId}
              isOpen={row.line.id === openId}
              again={again?.id === row.line.id ? again.state : undefined}
              words={words}
              onOpen={() => setOpenId(row.line.id)}
              onGo={() => {
                setOpenId(row.line.id)
                player.goTo(row.line.from + 0.01)
                player.play()
              }}
              onText={(text) => change(row.line.id, { text, isTheirs: true, other: undefined })}
              onReadAgain={() => act.readLine(row.line.id)}
              onOther={() => act.takeOther(row.line.id)}
              onEnd={(end) => onLines(moveLine(lines, row.line.id, end, player.at()))}
              onRemove={() => {
                setRemoved(row.line)
                onLines(lines.filter(({ id }) => id !== row.line.id))
              }}
            />
          ) : (
            <PartRow key={row.part.id} part={row.part} hands={hands} stills={stills} words={words} onAgain={() => act.readAgain(row.part.id)} />
          ),
        )}
      </ol>
      {canAdd && (
        <TextButton onClick={add} className="-ml-2 self-start">
          {words.lines.add}
        </TextButton>
      )}
    </>
  )
}

/** Drawn when it comes into sight, and not before. */
function Still({ stills, at }: { stills?: Stills; at: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const picture = canvas.current
    if (!picture || !stills) return
    const eye = new IntersectionObserver(([seen]) => {
      if (!seen?.isIntersecting) return
      eye.disconnect()
      stills.draw(picture, at)
    }, { rootMargin: '300px' })
    eye.observe(picture)
    return () => eye.disconnect()
  }, [stills, at])
  return <canvas ref={canvas} width={160} height={120} aria-hidden />
}

type LineRowProps = {
  line: Line
  stills?: Stills
  isNow: boolean
  isOpen: boolean
  again?: 'reading' | 'same' | 'failed'
  words: VideoWords
  onOpen: () => void
  onReadAgain: () => void
  onOther: () => void
  onGo: () => void
  onText: (text: string) => void
  onEnd: (end: 'from' | 'to') => void
  onRemove: () => void
}

function LineRow({ line: { id, from, to, text, other }, stills, isNow, isOpen, again, words, onOpen, onGo, onText, onEnd, onRemove, onReadAgain, onOther }: LineRowProps) {
  const time = clock(from)
  return (
    <li data-id={id} data-now={isNow} aria-current={isNow || undefined} className="line">
      <button type="button" onClick={onGo} aria-label={words.lines.go(time)} className="line-go">
        <Still stills={stills} at={from + (to - from) * STILL_AT} />
        <time>{time}</time>
      </button>
      <div lang="en" className="line-write">
        <Marked text={text} />
        <textarea
          rows={1}
          value={text}
          aria-label={words.lines.text(time)}
          // A new empty line is there to be typed in.
          ref={(box) => void (isOpen && !text && box?.focus())}
          onFocus={onOpen}
          onChange={(event) => onText(event.target.value.replaceAll('\n', ' '))}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
        />
      </div>
      {other && (
        <button type="button" onClick={onOther} className="line-other">
          {words.lines.or} <b lang="en">{other.text}</b>
        </button>
      )}
      {isOpen && (
        <div className="line-tools">
          {again === 'reading' ? <output className="animate-pulse px-2 py-2.5 text-body motion-reduce:animate-none">{words.lines.readingAgain}</output> : <TextButton onClick={onReadAgain}>{words.lines.readAgain}</TextButton>}
          <TextButton onClick={() => onEnd('from')}>{words.lines.starts}</TextButton>
          <TextButton onClick={() => onEnd('to')}>{words.lines.ends}</TextButton>
          <button type="button" onClick={onRemove} aria-label={words.lines.remove} title={words.lines.remove} className="grid size-11 cursor-pointer place-items-center rounded-full text-ink-quiet hover:bg-white hover:text-ink">
            <Trash2 aria-hidden className="size-5" />
          </button>
          {(again === 'same' || again === 'failed') && <output className="w-full px-2 text-body text-ink-quiet">{again === 'same' ? words.lines.same : words.lines.failedAgain}</output>}
        </div>
      )}
    </li>
  )
}

/** Names, days, numbers and "not", underlined behind the words. A box you type in can't mark its own. */
const Marked = memo(function Marked({ text }: { text: string }) {
  return (
    <div aria-hidden>
      {markFacts(text).map(({ text: piece, marked }, i) => (marked ? <mark key={i} className="worth-a-look">{piece}</mark> : piece))}{' '}
    </div>
  )
})

type PartRowProps = { part: Part; hands: readonly number[]; stills?: Stills; words: VideoWords; onAgain: () => void }

function PartRow({ part: { from, to, state }, hands, stills, words: { lines }, onAgain }: PartRowProps) {
  const path = useMemo(() => handPath(hands.slice(Math.floor(from * LOOKS_PER_SECOND), Math.ceil(to * LOOKS_PER_SECOND)), LINE), [hands, from, to])
  const isOver = state === 'failed' || state === 'read'
  return (
    <li className="line">
      <span className="line-go cursor-default">
        <Still stills={stills} at={from + 1} />
        <time>{clock(from)}</time>
      </span>
      {isOver ? (
        <span className="flex flex-wrap items-center gap-x-2 self-center text-body text-ink-quiet">
          {state === 'read' ? lines.nothing : lines.failed}
          {state === 'failed' && <TextButton onClick={onAgain}>{lines.again}</TextButton>}
        </span>
      ) : (
        <span className="written line-part" data-beat={state === 'reading' ? 'reading' : 'checking'}>
          <svg viewBox={`0 0 ${LINE.width} ${LINE.height}`} preserveAspectRatio="none" aria-hidden className={`written-line ${state === 'reading' ? '' : 'opacity-40!'}`}>
            <path d={path} className="stroke-stroke" />
          </svg>
          <span aria-hidden className="written-pen" />
          <span className="sr-only">{state === 'reading' ? lines.reading : lines.waiting}</span>
        </span>
      )}
    </li>
  )
}
