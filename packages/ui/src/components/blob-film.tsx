'use client'

import { useFilm } from '../hooks/use-film'

/** A clip kept on this device, going round without sound. */
export function BlobFilm({ clip, label, className = '' }: { clip: Blob; label: string; className?: string }) {
  const player = useFilm({ clip })
  return <video ref={player} aria-label={label} muted loop playsInline className={className} />
}
