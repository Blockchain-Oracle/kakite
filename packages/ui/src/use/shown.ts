import type { Seen } from '@kakite/core/signing/seen'
import { useCallback } from 'react'

/** For `<canvas ref={useShown(signer.seen)} />`: the signer or you, moving in it. Every window and every box has a canvas of its own. */
export const useShown = (seen: Seen | undefined) =>
  useCallback((place: HTMLCanvasElement | null) => (place && seen ? seen.shows(place) : undefined), [seen])
