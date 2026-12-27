'use client'

import { useEffect, useRef, useState } from 'react'
import type { Cutout } from '@app/ui/signed/cutout'
import { Signer } from '@app/ui/signed/signer'
import { Marked } from '../landing/desk'
import { filmOf, PEOPLE } from '../landing/films'
import { type Beat, LESS_MOVEMENT, signIt, useInView, useMedia, useShow, useWatching, wait } from '../landing/show'
import { Written } from '../landing/written'

const FILM = 'thursday'

/** The whole product on one screen: she signs, her hands become a line, and the line becomes words. */
export function TalkOpening() {
  const [beat, setBeat] = useState<Beat>('still')
  const [signer, setSigner] = useState<Cutout | null>()
  const [box, isInView] = useInView(0.5)
  const line = useRef<HTMLDivElement>(null)
  const wantsLess = useMedia(LESS_MOVEMENT)
  const isWatching = useWatching()

  useEffect(() => signer?.prepare(filmOf(FILM)), [signer])

  useShow(
    isInView && isWatching && signer !== undefined && !wantsLess,
    'opening',
    async (signal) => {
      setBeat('said')
      signer?.rest(PEOPLE.you.rest)
      await wait(900, signal)
      setBeat('signing')
      await signIt(signer ?? null, FILM, signal, line.current)
      if (signal.aborted) return
      signer?.rest(PEOPLE.you.rest)
      setBeat('checking')
      await wait(1_200, signal)
      setBeat('writing')
      await wait(620, signal)
      setBeat('written')
    },
    () => {
      signer?.pause()
      setBeat('still')
    },
  )

  return (
    <section ref={box} className="studio talk-opening" aria-labelledby="talk-1">
      <div className="talk-signer">
        <Signer still={PEOPLE.you.still} label="Someone signs: I can’t come tomorrow. Can we meet on Thursday?" eager onReady={setSigner} />
      </div>
      <div className="talk-words">
        <h1 id="talk-1">Sign it once. Your computer writes it, or does it.</h1>
        <div className="talk-paper">
          <Written film={FILM} beat={beat} line={line}>
            <Marked text="I [can’t] come [tomorrow]. Can we meet on [Thursday]?" />
          </Written>
        </div>
      </div>
    </section>
  )
}
