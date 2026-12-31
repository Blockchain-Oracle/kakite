// A picture that moves, drawn once and shown wherever it's wanted. Every place has a plain canvas of its own with a copy in it. A canvas dies with
// the window it stands in, and the one that's drawn never leaves the page Kakite lives in. A browser also takes the oldest drawing away after
// about sixteen on one page, eight on a phone. What it costs: context/research/architecture/the-signers-picture.

export type Seen = {
  /** In this canvas too, until what comes back is called. What stands there now is in it at once. */
  shows: (place: HTMLCanvasElement) => () => void
  /** It's like a mirror already. */ isTurned: boolean
  /** Higher than wide: a phone that stands. */ isTall: boolean
}
type Source = HTMLCanvasElement | HTMLVideoElement
const sizeOf = (from: Source) =>
  'videoWidth' in from
    ? { width: from.videoWidth, height: from.videoHeight }
    : { width: from.width, height: from.height }

/** `again` after every new picture. Nobody looks: it does nothing. */
export function newSeen(from: Source, { isTurned = false, isTall = false } = {}) {
  const places = new Set<CanvasRenderingContext2D>()
  const copy = (pen: CanvasRenderingContext2D) => {
    const { width, height } = sizeOf(from)
    // A camera that's off has no picture any more. The last one stays.
    if (!width || !height) return
    if (pen.canvas.width !== width || pen.canvas.height !== height) Object.assign(pen.canvas, { width, height })
    else pen.clearRect(0, 0, width, height)
    pen.drawImage(from, 0, 0)
  }
  const seen: Seen = {
    isTurned,
    isTall,
    shows(place) {
      const pen = place.getContext('2d')
      if (!pen) return () => {}
      places.add(pen)
      copy(pen)
      return () => {
        places.delete(pen)
      }
    },
  }
  return { seen, again: () => places.forEach(copy) }
}
