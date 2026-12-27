import { useEffect, useState } from 'react'
import type { Language } from '@app/core/i18n'
import { sendingWords } from '@app/core/i18n/sending'
import { videoWords } from '@app/core/i18n/videos'
import { leftToday } from '@app/core/signing/left'
import { useFilming } from './use-filming'
import { useOutgoing } from './use-outgoing'
import { useVideoDesk } from './use-video-desk'

type PanelFilmWiring = { language: Language; base?: string; deviceId?: string }

/** A video on its way out of the panel: the sentence they've just signed, or a longer one filmed for it. */
export function usePanelFilm({ language, base, deviceId }: PanelFilmWiring) {
  const words = sendingWords(language)
  const { now, outgoing, openTurn } = useOutgoing(language)
  const [read, desk] = useVideoDesk(base)
  /** Filmed for this, so its words come in one after the other. */
  const [isLong, setIsLong] = useState(false)

  const filming = useFilming((clip) => {
    setIsLong(true)
    void outgoing.open(clip, () => [], { isReading: true })
    const when = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(Date.now())
    void desk.open(clip, videoWords(language).filming.name(when)).then(() => {
      const seconds = desk.get().video?.film.seconds
      if (seconds) void desk.start({ from: 0, to: Math.min(seconds, Math.max(1, leftToday.get() ?? seconds)) })
      else outgoing.hear([], false)
    })
  }, deviceId)

  useEffect(() => {
    if (!isLong) return
    return desk.listen(() => {
      const { video, isGoing } = desk.get()
      if (video) outgoing.hear(video.lines, isGoing || !video.isStarted)
    })
  }, [isLong, desk, outgoing])

  const { video, held, isGoing } = read
  const isRead = isLong && video?.isStarted === true && !isGoing
  const isFilming = filming.now.step !== 'off'
  const close = () => {
    filming.cancel()
    outgoing.close()
    // It's kept with their videos, and goes on being read when they open it there.
    if (isLong) desk.close()
    setIsLong(false)
  }
  return {
    hang: isFilming ? ('film' as const) : now.film ? ('send' as const) : undefined,
    filming,
    now,
    isLong,
    openTurn,
    outgoing,
    /** What came of reading it, when it needs saying. */
    note: !isRead ? undefined : held ? (held === 'your-day-used' || held === 'day-used' ? words.used : words.unread) : video.parts.some(({ state }) => state === 'failed') ? words.unread : video.lines.length === 0 ? words.nothing : undefined,
    /** What it says, for the memory. */
    says: () => now.lines.map(({ text }) => text.trim()).filter(Boolean).join(' '),
    change: (id: string, text: string) => (isLong ? desk.changeLines(now.lines.map((line) => (line.id === id ? { ...line, text, isTheirs: true } : line))) : outgoing.change(id, text)),
    take: isLong ? desk.takeOther : undefined,
    close,
  }
}

export type PanelFilm = ReturnType<typeof usePanelFilm>
