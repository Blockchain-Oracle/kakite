// The picture you gave Kakite, big enough to read, with what it draws on it. You draw on it too, to say what "this" is.
import { addressOf } from '@kakite/core/places'
import { inList, type Box, type Mark, type Placed, type Sees } from '@kakite/core/asking/seeing'
import type { ToWrite, Written } from '@kakite/core/asking/writing'
import { X } from 'lucide-react'
import { createContext, use, useEffect, useEffectEvent, useRef, useState, type TouchEvent } from 'react'
import { fromFile, fromWindow, hasSound, pictureIn, soundIn, type Given } from '../data/picture.ts'
import { giveSound } from '../data/played.ts'
import { device } from '../engine/device.ts'
import { toldOnce } from '../data/told.ts'
import { asPicture, Drawn } from '../parts/drawn.tsx'
import { Pad } from '../parts/pad.tsx'
import { useNote } from '../use/note.ts'
import { useWhere } from '../parts/which-window.tsx'

/** Everything about the picture that's there now. A question that was asked before it changed still finds it as it is. */
type There = {
  given?: Given | undefined
  marks: Mark[]
  /** They asked for the drawing itself. Then it stays when the answer is closed. */
  isAsked: boolean
  /** Their own line round something. */
  round?: { path: string; box: Box } | undefined
  answered?: ToWrite['answered']
  /** Where, and whose. */
  at?: string
}
/** Shown smaller than this, the lines get thinner with it. A phone shows a whole letter in the width of a hand. */
const FULL_LINES = 720,
  THINNEST = 0.6
const NOTHING: There = { marks: [], isAsked: false }

export type Showing = ReturnType<typeof useShowing>

export const ShowingContext = createContext<Showing | undefined>(undefined)
/** As it is now. An answer that came earlier still sees the picture change. */
export const usePicture = () => use(ShowingContext)!

/** `here`: this place, and this person. Somewhere else the picture is gone. */
export function useShowing(here: string, given: () => void) {
  const note = useNote(),
    { go } = useWhere()
  const there = useRef(NOTHING),
    [last, setLast] = useState(NOTHING),
    now = last.at === here ? last : NOTHING
  const isAt = useRef(here)
  useEffect(() => {
    isAt.current = here
  }, [here])
  const itsNow = () => (there.current.at === isAt.current ? there.current : NOTHING)
  /** How many units of the picture make one point on the screen. */
  const one = useRef(1)
  const [isOver, setIsOver] = useState(false),
    [isLooking, setIsLooking] = useState(false)
  const set = (next: There) => {
    there.current = { ...next, at: isAt.current }
    setLast(there.current)
  }
  /** What they had asked, when it turned out that it needs a picture. */
  const waiting = useRef<{ ask: () => void; at: string }>(undefined)

  const give = (picture: Given) => {
    set({ ...NOTHING, given: picture })
    const ask = waiting.current
    waiting.current = undefined
    given()
    if (ask?.at === isAt.current) ask.ask()
  }
  const giveFrom = async (from: () => Promise<Given | undefined>) => {
    try {
      const picture = await from()
      if (picture) give(picture)
    } catch {
      note({ words: 'I can’t open that. Give me a picture.' })
    }
  }
  /** Somebody talks in it, so it's signed, and that has a place of its own. */
  const signIt = (file: File) => {
    giveSound(file)
    go(addressOf('in-person', 'plays'))
  }
  const giveFile = (file: File) => (hasSound(file) ? signIt(file) : void giveFrom(() => fromFile(file)))
  const giveWindow = () => giveFrom(fromWindow)
  const wipe = () => {
    if (itsNow().marks.length) set({ ...itsNow(), marks: [], isAsked: false })
  }
  const close = () => {
    waiting.current = undefined
    set(NOTHING)
  }

  /** What goes along with a question. Nothing, when there's no picture. */
  const forQuestion = (): { sees: Sees; how: Partial<ToWrite> } | undefined => {
    const { given: it, round, marks, answered } = itsNow()
    if (!it) return undefined
    const { picture, width, height } = it
    return {
      sees: { picture, width, height, ...(round && { points: { by: 'pen', box: round.box } }) },
      how: { isReading: true, drawn: inList(marks), ...(answered && { answered }) },
    }
  }
  /** What came back about it: it's drawn, or taken away. */
  const land = (asked: string, sees: Sees, { is, words, english, marks: added = [], stays }: Written) => {
    // It may be another picture by now.
    if (is === 'keep' || !('picture' in sees) || itsNow().given?.picture !== sees.picture) return
    if (is === 'clear' && !itsNow().marks.length) return close()
    const isAnswer = is === 'answer' || is === 'which' || is === 'draw',
      old = stays ? itsNow() : NOTHING,
      marks = [...old.marks, ...added]
    set({
      given: itsNow().given,
      marks,
      isAsked: is === 'draw' || old.isAsked,
      answered: isAnswer && words ? { asked, said: english ?? words } : itsNow().answered,
    })
  }
  const withMarks = () => {
    const { given: it, marks } = itsNow()
    return it && asPicture({ ...it, one: one.current, marks: marks.map(placed) })
  }

  // Pasted or dropped anywhere on the page. Words that are pasted go where they always went.
  useEffect(() => {
    const hasFile = ({ dataTransfer }: DragEvent) => dataTransfer?.types.includes('Files')
    const take = (from: DataTransfer | null, event: Event) => {
      const file = pictureIn(from) ?? soundIn(from)
      if (file) {
        event.preventDefault()
        giveFile(file)
      } else if (from?.files.length) {
        event.preventDefault()
        note({ words: 'I can’t open that. Give me a picture, a voice message or a video.' })
      }
    }
    const paste = (event: ClipboardEvent) => take(event.clipboardData, event)
    const over = (event: DragEvent) => {
      if (hasFile(event)) {
        event.preventDefault()
        setIsOver(true)
      }
    }
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget) setIsOver(false)
    }
    const drop = (event: DragEvent) => {
      setIsOver(false)
      if (hasFile(event)) take(event.dataTransfer, event)
    }
    document.addEventListener('paste', paste)
    document.addEventListener('dragover', over)
    document.addEventListener('dragleave', leave)
    document.addEventListener('drop', drop)
    return () => {
      document.removeEventListener('paste', paste)
      document.removeEventListener('dragover', over)
      document.removeEventListener('dragleave', leave)
      document.removeEventListener('drop', drop)
    }
  })

  return {
    now,
    isOver,
    isLooking,
    setIsLooking,
    giveFile,
    giveWindow,
    wipe,
    close,
    forQuestion,
    land,
    withMarks,
    /** Asked once there's a picture. */
    waitFor: (ask: () => void) => {
      waiting.current = { ask, at: isAt.current }
    },
    stopWaiting: () => {
      waiting.current = undefined
    },
    pointAt: (path: string, box: Box) => set({ ...itsNow(), marks: [], isAsked: false, round: { path, box } }),
    sized: (units: number) => {
      one.current = units
    },
  }
}

/** On a picture a mark's place is known already. */
const placed = ({ piece: _, words: __, ...mark }: Mark): Placed => mark

/** A tall picture gets small when there's a long answer beside it. If that costs more than this, it comes closer to what's marked. */
const TOO_SMALL = 0.8
/** With nothing marked, only when it would be no more than a stamp. Then its top is there. */
const A_STAMP = 0.5

/** How big it is and where, in a room of this size. `whole`: they want to see all of it. */
function fitted({ width, height }: Given, marks: Mark[], room: { wide: number; high: number }, isWhole: boolean) {
  const whole = Math.min(room.wide, width),
    all = Math.min(whole, (room.high * width) / height),
    boxes = marks.flatMap(({ box }) => (box ? [box] : []))
  const canBeClose = all < whole * (boxes.length ? TOO_SMALL : A_STAMP),
    isClose = canBeClose && !isWhole,
    wide = isClose ? whole : all,
    one = width / wide,
    high = height / one
  /** So far up it can be moved. */
  const end = Math.min(0, room.high - high)
  if (!isClose) return { wide, one, canBeClose, top: (room.high - high) / 2, end: undefined }
  if (!boxes.length) return { wide, one, canBeClose, top: 0, end }
  const middle = (Math.min(...boxes.map(([, y]) => y)) + Math.max(...boxes.map(([, y, , h]) => y + h))) / 2 / one
  return { wide, one, canBeClose, top: Math.min(0, Math.max(end, room.high / 2 - middle)), end }
}
const between = (least: number, now: number, most: number) => Math.min(most, Math.max(least, now))
/** How high two fingers are, and nothing for one. */
const middleOf = ({ touches }: TouchEvent) =>
  touches.length > 1 ? (touches[0]!.clientY + touches[1]!.clientY) / 2 : undefined

export function Shown() {
  const {
    now: { given, marks, round },
    isLooking,
    close,
    pointAt,
    sized,
  } = usePicture()
  const inside = useRef<HTMLDivElement>(null),
    [room, setRoom] = useState<{ wide: number; high: number }>(),
    [tip] = useState(() => toldOnce('draw-round'))
  useEffect(() => {
    if (!inside.current) return
    const look = new ResizeObserver(([seen]) => {
      if (seen) setRoom({ wide: seen.contentRect.width, high: seen.contentRect.height })
    })
    look.observe(inside.current)
    return () => look.disconnect()
  }, [])
  const [isWhole, setIsWhole] = useState(false),
    [moved, setMoved] = useState<{ marks: Mark[]; by: number }>(),
    [isMoving, setIsMoving] = useState(false)
  const {
    wide,
    one,
    top: usual,
    end,
    canBeClose,
  } = given && room
    ? fitted(given, marks, room, isWhole)
    : { wide: 0, one: 1, top: 0, end: undefined, canBeClose: false }
  // A new drawing brings them to where that is.
  const top = end === undefined || moved?.marks !== marks ? usual : between(end, moved.by, 0)
  const move = (by: number) => {
    if (end !== undefined) setMoved({ marks, by: between(end, top + by, 0) })
  }
  // One finger draws, so two of them move it. A mouse has its wheel.
  const from = useRef<number>(undefined)
  // Until both are lifted: one that stays a moment longer isn't drawing.
  const fingers = (touch: TouchEvent) => {
    from.current = middleOf(touch)
    setIsMoving((was) => touch.touches.length > (was ? 0 : 1))
  }
  const go = (touch: TouchEvent) => {
    const at = middleOf(touch)
    if (at === undefined || from.current === undefined) return
    move(at - from.current)
    from.current = at
  }
  const lines = one * Math.min(1, Math.max(THINNEST, wide / FULL_LINES))
  const measured = useEffectEvent(sized)
  useEffect(() => measured(lines), [lines])
  if (!given) return null
  const { picture, width, height, ink } = given,
    drawn = marks.map(placed)
  return (
    <section className="shown" aria-label="Your picture">
      <div className="shown-top">
        <button type="button" className="btn plain round" aria-label="Put the picture away" onClick={close}>
          <X size={20} aria-hidden />
        </button>
        {canBeClose && (
          <button type="button" className="btn plain" onClick={() => setIsWhole(!isWhole)}>
            {isWhole ? 'Closer' : 'Show all'}
          </button>
        )}
      </div>
      <div
        className="shown-room"
        ref={inside}
        data-moves={end === undefined ? undefined : ''}
        onWheel={(turned) => {
          if (!turned.ctrlKey) move(-turned.deltaY)
        }}
        onTouchStart={fingers}
        onTouchMove={go}
        onTouchEnd={fingers}
        onTouchCancel={fingers}
      >
        <div
          className="shown-in"
          data-looks={isLooking || undefined}
          data-moving={isMoving || (moved && moved.marks === marks) || undefined}
          style={{ width: wide, height: height / one, translate: `0 ${top}px` }}
        >
          <img src={picture} alt="" draggable={false} />
          {drawn.length > 0 && (
            <Drawn key={JSON.stringify(drawn)} marks={drawn} width={width} height={height} one={lines} ink={ink} />
          )}
          {!drawn.length && round && (
            <div data-still="">
              <Drawn marks={[{ how: 'pen', path: round.path }]} width={width} height={height} one={lines} />
            </div>
          )}
          <Pad key={round?.path} width={width} height={height} one={one} drew={pointAt} isOff={isMoving} />
        </div>
      </div>
      {tip && !round && <p className="tip">Draw round something, and “this” means that.</p>}
    </section>
  )
}

/** Where it lands when they let go. */
export const DropHere = () => (
  <div className="drop-here">
    <p>Let go, and I’ll look at it</p>
  </div>
)

/** Saves it where this device keeps pictures. False when a finger has to press for it first, or when they closed the list without saving. */
export async function savePicture(picture: Blob, isPressed: boolean): Promise<boolean> {
  const { savePicture: save } = device(),
    name = `Kakite ${new Date().toLocaleString('sv').replaceAll(':', '.')}.png`
  if (save) {
    await save(await picture.arrayBuffer())
    return true
  }
  const file = new File([picture], name, { type: 'image/png' })
  // On a phone that's the list where "Save to Photos" is.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    if (!isPressed) return false
    return navigator.share({ files: [file] }).then(
      () => true,
      () => false,
    )
  }
  const address = URL.createObjectURL(file)
  Object.assign(document.createElement('a'), { href: address, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(address), 10_000)
  return true
}
