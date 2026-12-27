'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { Language } from '@app/core/i18n'
import type { VideoWords } from '@app/core/i18n/videos'
import { type Video, keepVideo, keptVideo, removeVideo } from '@app/core/videos/store'
import { BlobImage } from '../components/blob-image'
import { TextButton } from '../components/button'
import { clock } from './film-strip'

const saysOf = ({ isStarted, isLooked, parts, lines }: Video, { mine }: VideoWords) => {
  if (!isStarted) return mine.unread
  if (!isLooked || parts.some(({ state }) => state === 'waiting' || state === 'reading')) return mine.half
  return mine.lines(lines.filter(({ text }) => text.trim()).length)
}

type MyVideosProps = { videos: Video[]; language: Language; words: VideoWords; onOpen: (id: string) => void }

/** The ones from before, on this device. */
export function MyVideos({ videos, language, words, onOpen }: MyVideosProps) {
  const [removed, setRemoved] = useState<{ video: Video; film: Blob }>()
  const remove = async (id: string) => {
    setRemoved(await keptVideo(id).catch(() => undefined))
    await removeVideo(id)
  }
  const when = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' })
  if (videos.length === 0 && !removed) return null
  return (
    <section aria-labelledby="my-videos" className="mt-8">
      <h2 id="my-videos" className="text-reading font-semibold">
        {words.mine.title}
      </h2>
      <p className="text-body text-ink-quiet">{words.where}</p>
      {removed && (
        <p className="mt-2 flex items-center gap-1 text-body">
          <output>{words.mine.removed}</output>
          <TextButton
            onClick={() => {
              void keepVideo(removed.video, removed.film)
              setRemoved(undefined)
            }}
          >
            {words.mine.undo}
          </TextButton>
        </p>
      )}
      <ul className="mt-3 -mx-2 grid gap-1">
        {videos.map((video) => (
          <li key={video.id} className="flex min-w-0 items-center gap-1 rounded-card transition-colors duration-touch hover:bg-blush">
            <button type="button" onClick={() => onOpen(video.id)} className="flex min-w-0 grow cursor-pointer items-center gap-3.5 p-2 text-left">
              <span className="studio relative aspect-4/3 w-20 shrink-0 overflow-clip rounded-field">{video.still && <BlobImage blob={video.still} className="absolute inset-0 size-full object-cover" />}</span>
              <span className="min-w-0">
                <span className="block truncate text-body font-semibold">{video.name}</span>
                <span className="block text-small text-ink-quiet">
                  {[when.format(video.at), clock(video.film.seconds), saysOf(video, words)].join(' · ')}
                </span>
              </span>
            </button>
            <button type="button" onClick={() => void remove(video.id)} aria-label={`${words.mine.remove}: ${video.name}`} title={words.mine.remove} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink-quiet hover:bg-studio hover:text-ink">
              <Trash2 aria-hidden className="size-5" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
