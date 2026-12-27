'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { Cutout } from '@app/ui/signed/cutout'
import { Signer } from '@app/ui/signed/signer'
import { filmOf, FILMS, PEOPLE } from './films'
import { LESS_MOVEMENT, useInView, useMedia, useShow, useWatching } from './show'

/** A video you've signed, in its folder. She signs it when you reach it, and again whenever you point at it. */
export function Folder({ href, label }: { href: string; label: string }) {
  const [box, isInView] = useInView(0.6)
  const [signer, setSigner] = useState<Cutout | null>()
  const [points, setPoints] = useState(0)
  const wantsLess = useMedia(LESS_MOVEMENT)
  const isWatching = useWatching()

  useShow(
    isInView && isWatching && Boolean(signer) && !(wantsLess && points === 0),
    `folder-${points}`,
    async (signal) => {
      await signer?.play(filmOf('saturday'), { signal })
      if (!signal.aborted) signer?.rest(PEOPLE.you.rest)
    },
    () => signer?.pause(),
  )

  return (
    <Link href={href} className="folder" onPointerEnter={(event) => event.pointerType === 'mouse' && setPoints(points + 1)}>
      <span className="sr-only">{label}</span>
      <span ref={box} aria-hidden className="folder-shape">
        <span className="folder-back" />
        <span className="folder-paper" />
        <span className="folder-photo">
          <Signer still={PEOPLE.you.still} label="" onReady={setSigner} className="folder-signer" />
          <strong lang="en">{FILMS.saturday}</strong>
        </span>
        <span className="folder-front">
          <span>CC</span>
        </span>
      </span>
    </Link>
  )
}
