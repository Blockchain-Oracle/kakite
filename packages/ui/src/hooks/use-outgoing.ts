import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Language } from '@app/core/i18n'
import { sendingWords } from '@app/core/i18n/sending'
import { stillOf } from '@app/core/kept/still'
import type { Read } from '@app/core/signing/turn'
import { linesUnder } from '@app/core/videos/lines'
import { createOutgoing } from '@app/core/videos/outgoing'
import { useDevice } from '../frame/device'

const colour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
/** The page's own colours and letters, for the strip under a film. */
export const filmLook = () => ({ paper: colour('--color-page'), ink: colour('--color-ink'), font: getComputedStyle(document.body).fontFamily })

/** The film they're about to send. It goes away with the screen. */
export function useOutgoing(language: Language) {
  const { films } = useDevice()
  const [outgoing] = useState(() =>
    createOutgoing({
      name: sendingWords(language).file,
      look: filmLook,
      hold: films && (async (file, film) => films.hold(file, (await stillOf(film, 'image/png')) ?? new Blob())),
    }),
  )
  const now = useSyncExternalStore(outgoing.listen, outgoing.get, outgoing.get)
  useEffect(() => outgoing.close, [outgoing])
  return {
    now,
    outgoing,
    /** The sentence they've just signed, as they have it now, under its own film. */
    openTurn: ({ clip, words }: Read, text: string) => void outgoing.open(clip, (seconds) => linesUnder(words, text, seconds)),
  }
}
