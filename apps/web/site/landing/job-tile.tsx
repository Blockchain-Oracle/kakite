import { useEffect, useState } from 'react'
import type { Cutout } from '@app/ui/signed/cutout'
import { Signer } from '@app/ui/signed/signer'
import { filmOf, FILMS, PEOPLE, type Person } from './films'
import { useShow, wait } from './show'

/** What the menu shows for each thing Kakite does. "first" means the English is there before the signing, as when it's read to you. */
export const TILES = {
  sign: { who: 'you', film: filmOf('recipe'), says: FILMS.recipe, first: false },
  read: { who: 'reader', film: filmOf('laptop'), says: FILMS.laptop, first: true },
  videos: { who: 'you', film: filmOf('saturday'), says: FILMS.saturday, first: true },
  calls: { who: 'sam', film: '/signers/screen.mp4', says: 'Can you see my screen?', first: false },
} as const satisfies Record<string, { who: Person; film: string; says: string; first: boolean }>

export type TileId = keyof typeof TILES
export const TILE_ORDER = ['sign', 'read', 'videos', 'calls'] as const satisfies TileId[]

const BREATH_MS = 900

type JobTileProps = {
  id: TileId
  name: { title: string; note: string }
  href: string
  /** The films are only fetched once the menu has been opened. */
  isLoaded: boolean
  isSigning: boolean
  onPoint: (isPointed: boolean) => void
  onSigned: () => void
  onPick: (event: React.MouseEvent) => void
}

/** One thing Kakite does, with someone who signs it the moment you point at it. */
export function JobTile({ id, name, href, isLoaded, isSigning, onPoint, onSigned, onPick }: JobTileProps) {
  const { who, film, says, first } = TILES[id]
  const [signer, setSigner] = useState<Cutout | null>()
  const [isSaid, setIsSaid] = useState(false)

  useEffect(() => signer?.prepare(film), [signer, film])

  useShow(
    isSigning && Boolean(signer),
    id,
    async (signal) => {
      while (!signal.aborted) {
        setIsSaid(false)
        await signer?.play(film, { signal })
        if (signal.aborted) return
        signer?.rest(PEOPLE[who].rest)
        setIsSaid(true)
        await wait(BREATH_MS, signal)
        onSigned()
      }
    },
    () => {
      setIsSaid(false)
      signer?.rest(PEOPLE[who].rest)
      signer?.pause()
    },
  )

  return (
    <li>
      <a
        href={href}
        className="notch-job"
        data-signing={isSigning}
        onClick={onPick}
        onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(true)}
        onPointerLeave={() => onPoint(false)}
        onFocus={(event) => event.currentTarget.matches(':focus-visible') && onPoint(true)}
        onBlur={() => onPoint(false)}
      >
        <span className="notch-picture" data-tile={id}>
          {isLoaded ? <Signer still={PEOPLE[who].still} label="" onReady={setSigner} className="notch-signer" /> : <img src={PEOPLE[who].still} alt="" width={700} height={720} loading="lazy" className="notch-signer" />}
          <span lang="en" className="notch-says" data-on={first || isSaid}>
            {says}
          </span>
        </span>
        <strong>{name.title}</strong>
        <span className="notch-note">{name.note}</span>
      </a>
    </li>
  )
}
