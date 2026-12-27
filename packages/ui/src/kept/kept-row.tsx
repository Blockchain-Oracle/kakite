'use client'

import { useEffect, useState } from 'react'
import type { Language } from '@app/core/i18n'
import type { FrameWords } from '@app/core/i18n/frame'
import { type KeptTurn, updateTurn } from '@app/core/kept/store'
import { markFacts } from '@app/core/signing/marks'
import { BlobFilm } from '../components/blob-film'
import { BlobImage } from '../components/blob-image'
import { Button, TextButton } from '../components/button'
import { useDevice } from '../frame/device'
import { Choice } from '../signing/sentence'
import { SmallLine } from '../signing/small-line'

const COPIED_FOR_MS = 2_000

type KeptRowProps = {
  turn: KeptTurn
  language: Language
  words: FrameWords['kept']
  isOpen: boolean
  onOpen: () => void
  onRemove: () => void
}

/** One thing you signed. Press it and the small picture grows into the film of you signing it. */
export function KeptRow({ turn, language, words, isOpen, onOpen, onRemove }: KeptRowProps) {
  const { at, text, written, other, did, into, still, clip, lines, mirrored } = turn
  const used = written?.text ?? text
  const device = useDevice()
  const [isCopied, setIsCopied] = useState(false)
  const time = new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(at)

  const copy = () =>
    void device.copy(used).then(() => {
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), COPIED_FOR_MS)
    })
  const pick = (right: string) => void updateTurn({ ...turn, text: right, written: undefined, other: undefined })

  return (
    <li id={turn.id} className="kept" data-open={isOpen}>
      <button type="button" aria-expanded={isOpen} onClick={onOpen} className="kept-row">
        <span className={`kept-picture studio ${mirrored ? '[&>*]:-scale-x-100' : ''}`}>
          {still && <BlobImage blob={still} className="absolute inset-0 size-full object-cover" />}
          {isOpen && clip && <BlobFilm clip={clip} label={words.clip} className="absolute inset-0 size-full object-cover" />}
        </span>
        <span className="min-w-0">
          <span lang="en" className="kept-text">
            {text}
          </span>
          {written && (
            <span lang={written.to} dir="auto" className={`mt-1 block text-body ${isOpen ? 'whitespace-pre-line' : 'truncate'}`}>
              {written.text}
            </span>
          )}
          {did && (
            <span lang="en" className={`mt-1 block text-body text-ink-quiet ${isOpen ? '' : 'truncate'}`}>
              {did}
            </span>
          )}
          {into && <WentInto app={into} words={words} />}
          {lines && <SmallLine lines={lines} className="mt-2 block h-4 w-40 max-w-full" />}
          {other && !isOpen && <span className="mt-1.5 block text-small font-semibold text-accent">{words.pick}</span>}
        </span>
        <time dateTime={new Date(at).toISOString()} className="kept-time">
          {time}
        </time>
      </button>
      <div className="kept-more" inert={!isOpen}>
        <div className="min-h-0 overflow-clip">
          {other ? (
            <fieldset className="grid gap-3 pt-2 pb-4">
              <legend className="mb-3 text-reading font-semibold">{words.pick}</legend>
              <Choice name={words.first} pieces={markFacts(text)} onPick={() => pick(text)} />
              <Choice name={words.second} pieces={markFacts(other)} onPick={() => pick(other)} />
            </fieldset>
          ) : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1 pb-5">
              <Button look="primary" onClick={copy} className="min-w-28">
                {isCopied ? words.copied : words.copy}
              </Button>
              <a href={`mailto:?body=${encodeURIComponent(used)}`} className="inline-flex min-h-11 items-center px-2 text-body font-semibold underline decoration-1 underline-offset-4 hover:text-accent">
                {words.email}
              </a>
              <TextButton onClick={onRemove} className="ml-auto">
                {words.remove}
              </TextButton>
            </div>
          )}
        </div>
      </div>
      <output className="sr-only">{isCopied && words.copied}</output>
    </li>
  )
}

function WentInto({ app, words }: { app: NonNullable<KeptTurn['into']>; words: FrameWords['kept'] }) {
  const { iconOf } = useDevice()
  const [icon, setIcon] = useState<string | null>()
  useEffect(() => {
    let isHere = true
    if (app.bundleId) void iconOf?.(app.bundleId).then((found) => isHere && setIcon(found))
    return () => void (isHere = false)
  }, [app.bundleId, iconOf])
  return (
    <span className="mt-1 flex items-center gap-1.5 text-body text-ink-quiet">
      {icon && <img src={`data:image/png;base64,${icon}`} alt="" className="size-5" />}
      {words.into(app.name)}
    </span>
  )
}
