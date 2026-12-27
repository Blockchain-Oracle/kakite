// Small pictures of the moments a film's lines were signed. Drawn one after another, only for the ones in sight.
import { faceFrame } from '../signing/framing'
import { openInput } from '../signing/passage'

const SIZE = { width: 160, height: 120 } as const

type Wish = { canvas: HTMLCanvasElement; at: number }

export function createStills(film: Blob) {
  const wishes: Wish[] = []
  let isBusy = false
  const over = new AbortController()
  const opened = (async () => {
    const [{ CanvasSink }, { input, track }] = await Promise.all([import('mediabunny'), openInput(film)])
    const [start, width, height] = await Promise.all([track.getFirstTimestamp(), track.getDisplayWidth(), track.getDisplayHeight()])
    return { input, start, pictures: new CanvasSink(track, { ...SIZE, crop: faceFrame({ width, height }, SIZE), fit: 'fill', poolSize: 1 }) }
  })()

  const drawAll = async () => {
    if (isBusy) return
    isBusy = true
    try {
      const { pictures, start } = await opened
      for (let wish = wishes.shift(); wish && !over.signal.aborted; wish = wishes.shift()) {
        const picture = await pictures.getCanvas(start + wish.at)
        if (picture) wish.canvas.getContext('2d')?.drawImage(picture.canvas, 0, 0)
      }
    } catch {
      // Without pictures the lines still work.
    } finally {
      isBusy = false
    }
  }

  return {
    draw: (canvas: HTMLCanvasElement, at: number) => {
      wishes.push({ canvas, at })
      void drawAll()
    },
    close: () => {
      over.abort()
      void opened.then(({ input }) => input.dispose(), () => {})
    },
  }
}

export type Stills = ReturnType<typeof createStills>
