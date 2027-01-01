// What they selected in Kakite's own page, so they can sign about it: "What does this mean?"
import { shortly } from '@kakite/core/kept/thing'
import { MOST_TO_WRITE } from '@kakite/core/asking/writing'
import { X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'

/** While they're still dragging over it, it changes with every letter. */
const SETTLES_MS = 250

export type About = { words: string; isCut: boolean }
export type Selecting = ReturnType<typeof useAbout>

/** `here`: this place, and this person. In many browsers a press on Kakite takes the selection away. So it's remembered, until they press somewhere else. */
export function useAbout(here: string, shape: RefObject<HTMLElement | null>) {
  const [last, setLast] = useState<About & { at: string }>(),
    isOnShape = useRef(false)
  const look = useEffectEvent(() => {
    const now = getSelection(),
      from = now?.anchorNode,
      place = document.querySelector('main'),
      box = document.activeElement
    // Only what can be read in the place itself. What's typed into a box there is still being written.
    const isTyping = (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement) && place?.contains(box)
    const words = from && place?.contains(from) && !isTyping ? now.toString().trim() : ''
    if (words) setLast({ words: words.slice(0, MOST_TO_WRITE), isCut: words.length > MOST_TO_WRITE, at: here })
    else if (!isOnShape.current && !shape.current?.contains(from ?? null)) setLast(undefined)
  })
  useEffect(() => {
    let settles: ReturnType<typeof setTimeout> | undefined
    const changed = () => {
      clearTimeout(settles)
      settles = setTimeout(() => look(), SETTLES_MS)
    }
    const pressed = ({ target }: PointerEvent) => {
      isOnShape.current = target instanceof Node && Boolean(shape.current?.contains(target))
    }
    document.addEventListener('selectionchange', changed)
    document.addEventListener('pointerdown', pressed, true)
    return () => {
      clearTimeout(settles)
      document.removeEventListener('selectionchange', changed)
      document.removeEventListener('pointerdown', pressed, true)
    }
  }, [shape])
  return {
    now: last?.at === here ? last : undefined,
    /** This place, and this person. */ here,
    drop: () => {
      setLast(undefined)
      getSelection()?.removeAllRanges()
    },
  }
}

/** So they can see what "this" is. */
export const AboutWords = ({ words, isCut, drop }: About & { drop: () => void }) => (
  <p className="about">
    <span dir="auto">
      {isCut ? 'About the first part of' : 'About'} “{shortly(words)}”
    </span>
    <button type="button" aria-label="It isn’t about this" onClick={drop}>
      <X size={17} aria-hidden />
    </button>
  </p>
)
