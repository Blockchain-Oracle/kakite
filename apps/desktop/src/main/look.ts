// Looks at the window in front when somebody signs about it, draws on it, and takes the drawing away when it doesn't fit any more.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { NeverLooked } from '@kakite/core/device/device'
import { INK_WIDE, inkOf } from '@kakite/core/asking/ink'
import type { Box, Mark, Placed, Sees, Unseen } from '@kakite/core/asking/seeing'
import { app, nativeImage, screen, shell } from 'electron'
import type { Kept, LooksHow } from '../contract.ts'
import * as glass from './glass.ts'
import { isMarked } from './held.ts'
import { kept } from './kept.ts'
import { hearScrolls, isDrawingRight, lookAt, mayType, pictureOf, placesOf, type Seen } from './mac.ts'
import { allow, theirExclusion, never } from './never.ts'

/** What's under a drawing is asked for this often: did it move? */
const FITS_EVERY_MS = 400
/** An answer never takes this long. Then the line round the window goes, whatever happened. */
const LOOKS_AT_MOST_MS = 60_000

/** Where the mouse was when they signed, if it wasn't on Kakite, at the start of the current question. */
let mouse: [number, number] | undefined
export function signedAt(isOnKakite: boolean) {
  const { x, y } = screen.getCursorScreenPoint()
  mouse = isOnKakite ? undefined : [x, y]
  once = []
  refused = undefined
}
let ring: Box | undefined
/** What was drawn has gone. `moved`: what was under it isn't there any more. */
type WhenGone = (why: 'moved' | null) => void
/** They drew round it on the glass. Their line stays, so they can see what "this" is. */
export async function drewRound(path: string, box: Box, whenGone: WhenGone) {
  ring = glass.onScreen(box)
  await glass.drewRound(path)
  wiped = whenGone
  await hearScrolls(true)
}

/** Only a personal exclusion can be lifted for this question. */
let refused: NeverLooked | undefined,
  once: string[] = []
export const lookAnyway = (how: 'once' | 'always') => {
  const excluded = refused
  refused = undefined
  if (!excluded) return
  if (how === 'once') once.push(excluded.id)
  else allow(excluded.id, excluded.name)
}

/** What was seen last. A picture has points of its own, so many to one on the screen. */
let last:
  | {
      frame: Box
      scale: number
      words: Box[]
      /** Where something stands on a picture. */ ink: Box[]
      /** It was the window in front, so it's known when that goes. */ isFront: boolean
    }
  | undefined

const CLOSED: Unseen = { unseen: 'closed' }
function notThere(leftOut: NonNullable<Seen['leftOut']>): Unseen {
  refused = theirExclusion(leftOut.id, leftOut.is)
  if (refused) return { unseen: 'leftOut', what: refused.name }
  return { unseen: leftOut.is === 'window' ? 'privateWindow' : 'private' }
}

/** `isWanted`: it's still the question that asked for it. */
export async function look(how: LooksHow, isWanted: () => boolean): Promise<Sees | Unseen> {
  if (!isWanted()) return CLOSED
  if (how === 'pick') return picture(true, isWanted)
  const { when, offers } = kept().sees,
    isItself = how === 'itself'
  if (when === 'never') return { unseen: 'never' }
  if (isItself && (!offers || when !== 'always')) return CLOSED
  if (when === 'ask' && how === 'words') return { unseen: 'ask' }
  if (!kept().types || !(await mayType(process.pid))) return { unseen: 'notAllowed' }
  if (!isWanted()) return CLOSED
  if (how === 'picture') return picture(false, isWanted)
  const seen = await read(
    { mouse: isItself ? null : (mouse ?? null), ring: isItself ? null : (ring ?? null), never: never(once) },
    isWanted,
  )
  if (isItself) return 'pieces' in seen && !seen.pieces.length ? { unseen: 'nothing' } : seen
  return 'unseen' in seen && seen.unseen === 'picture'
    ? seen
    : 'pieces' in seen && !seen.pieces.length
      ? picture(false, isWanted)
      : seen
}

/** The window in front, to do something in it. They asked for that, so it isn't asked again whether it may look. */
export async function lookToPress(
  { menus, never: where }: { menus: boolean; never: ReturnType<typeof never> },
  isWanted: () => boolean,
): Promise<{ list: number; sees: Extract<Sees, { pieces: unknown }>; site?: string } | Unseen> {
  if (kept().sees.when === 'never') return { unseen: 'never' }
  if (!kept().types || !(await mayType(process.pid))) return { unseen: 'notAllowed' }
  let list = 0,
    site: string | undefined
  const seen = await read({ mouse: null, ring: null, menus, never: where }, isWanted, (its, from) => {
    list = its
    site = from
  })
  return 'unseen' in seen
    ? seen
    : seen.pieces.length
      ? { list, sees: seen, ...(site && { site }) }
      : { unseen: 'nothing' }
}

async function read(
  asked: { mouse: [number, number] | null; ring: Box | null; menus?: boolean; never: ReturnType<typeof never> },
  isWanted: () => boolean,
  whichList?: (list: number, site?: string) => void,
): Promise<Extract<Sees, { pieces: unknown }> | Unseen> {
  const { list, leftOut, frame, title, pieces, isCut, points, site } = await lookAt(asked)
  // They closed Kakite, or asked something else, while it was still looking.
  if (!isWanted()) return CLOSED
  whichList?.(list, site)
  if (leftOut) return notThere(leftOut)
  if (!frame) return { unseen: 'picture' }
  looking(frame)
  last = {
    frame,
    scale: 1,
    ink: [],
    isFront: true,
    words: pieces.flatMap(({ at }) => (at ? [[frame[0] + at[0], frame[1] + at[1], at[2], at[3]] as Box] : [])),
  }
  return { width: frame[2], height: frame[3], ...(title && { title }), pieces, isCut, ...(points && { points }) }
}

let looks: ReturnType<typeof setTimeout> | undefined
function looking(frame: Box) {
  clearTimeout(looks)
  void glass.looksAt(frame)
  looks = setTimeout(() => void glass.looksAt(undefined), LOOKS_AT_MOST_MS)
}

export function stopLooking() {
  once = []
  clearTimeout(looks)
  void glass.looksAt(undefined)
}

async function picture(picks: boolean, isWanted: () => boolean): Promise<Sees | Unseen> {
  const { picture: seen, why, leftOut, isPicked } = await pictureOf({ picks, keeps: false, never: never(once) })
  if (!isWanted()) return CLOSED
  if (leftOut) return notThere(leftOut)
  if (!seen) return { unseen: why ?? 'nothing' }
  const { frame, width, height, title } = seen,
    scale = frame[2] / width
  looking(frame)
  last = {
    frame,
    scale,
    words: [],
    ink: inkIn(seen.picture, width).map(([x, y, w, h]) => [
      frame[0] + x * scale,
      frame[1] + y * scale,
      w * scale,
      h * scale,
    ]),
    isFront: !isPicked,
  }
  const to = ([x, y, w, h]: Box): Box => [(x - frame[0]) / scale, (y - frame[1]) / scale, w / scale, h / scale]
  const box = ring
    ? to(ring)
    : mouse && !picks
      ? to([mouse[0] - POINT, mouse[1] - POINT, POINT * 2, POINT * 2])
      : undefined
  return {
    width,
    height,
    ...(title && { title }),
    picture: `data:image/jpeg;base64,${seen.picture}`,
    ...(box && { points: { by: ring ? ('pen' as const) : ('mouse' as const), box } }),
  }
}
function inkIn(base64: string, wide: number): Box[] {
  const small = nativeImage.createFromBuffer(Buffer.from(base64, 'base64')).resize({ width: Math.min(INK_WIDE, wide) }),
    { width, height } = small.getSize()
  return width && height ? inkOf(small.toBitmap(), width, height, wide / width).busy : []
}
/** About this much round the tip of the mouse is what they mean. */
const POINT = 12

/* ---------- what's drawn ---------- */

let fits: ReturnType<typeof setInterval> | undefined,
  wiped: WhenGone = () => {}
export const isDrawn = () => glass.glassNow().marks.length > 0

/** Every mark goes where its words are at this moment. What has gone meanwhile isn't drawn. Says where they are. `stays`: what's there already belongs to it. */
export async function draw(
  marks: Mark[],
  stays: boolean,
  whenGone: WhenGone,
  /** Which look their numbers are from. */ list?: number,
): Promise<Placed[]> {
  clearTimeout(looks)
  ring = undefined
  if (stays && isDrawn() && !marks.length) {
    await glass.looksAt(undefined)
    return glass.glassNow().marks.map(({ box, ...mark }) => ({ ...mark, ...(box && { box: glass.onScreen(box) }) }))
  }
  stopWatching()
  const seen = last
  if (!marks.length || !seen) {
    await glass.wipe()
    return []
  }
  const {
      frame: [x, y],
      scale,
    } = seen,
    on = marks.filter((mark) => mark.piece !== undefined)
  const found = await placesOf(
    on.map(({ piece, words }) => ({ piece: piece!, ...(words && { words }), ...(list !== undefined && { list }) })),
  ).catch(() => [])
  const placed = marks.flatMap(({ piece, words, box, ...mark }): Placed[] => {
    if (mark.path) return [{ ...mark, from: { x, y, scale } }]
    const at =
      piece === undefined
        ? box && ([x + box[0] * scale, y + box[1] * scale, box[2] * scale, box[3] * scale] as Box)
        : found[on.findIndex((one) => one.piece === piece && one.words === words)]
    return at ? [{ ...mark, box: at }] : []
  })
  if (!placed.length) {
    await glass.wipe()
    return []
  }
  await glass.draw(placed, seen.frame, seen, stays)
  wiped = whenGone
  await hearScrolls(true)
  // Over a window they picked, only scrolling and Escape take it away.
  if (seen.isFront)
    fits = setInterval(
      () =>
        void isDrawingRight().then((isRight) => {
          if (!isRight && !isTyping) void wipe('moved')
        }),
      FITS_EVERY_MS,
    )
  return placed
}
/** While they type to Kakite, their app isn't in front. */
let isTyping = false
export const typesNow = (on: boolean) => {
  isTyping = on
}

function stopWatching() {
  clearInterval(fits)
  fits = undefined
  void hearScrolls(isMarked())
}
export async function wipe(why: 'moved' | null = null) {
  const was = isDrawn()
  clearTimeout(looks)
  ring = undefined
  stopWatching()
  await glass.wipe()
  if (was) wiped(why)
}

/* ---------- to keep it ---------- */

/** The window as it is now, and what's drawn on it, in the picture's own points. */
export async function pictureWithMarks(): Promise<Kept> {
  const { marks } = glass.glassNow(),
    { picture: seen } = await pictureOf({ picks: true, keeps: true, never: null })
  if (!seen) return { why: 'closed' }
  if (!last || seen.frame.some((one, i) => Math.abs(one - last!.frame[i]!) > SAME)) return { why: 'another' }
  const { frame, width, height } = seen,
    scale = width / frame[2],
    [left, top] = glass.onScreen([0, 0, 0, 0]),
    dx = left - frame[0],
    dy = top - frame[1]
  return {
    picture: `data:image/png;base64,${seen.picture}`,
    width,
    height,
    one: scale,
    marks: marks.map(({ box, from, ...mark }) => ({
      ...mark,
      ...(box && { box: [(box[0] + dx) * scale, (box[1] + dy) * scale, box[2] * scale, box[3] * scale] as Box }),
      ...(from && { from: { x: (from.x + dx) * scale, y: (from.y + dy) * scale, scale: from.scale * scale } }),
    })),
  }
}
/** They can pick another window than the one that's drawn on. */
const SAME = 3
const FOLDER = 'Kakite'
let saved = ''
export async function saveDrawing(bytes: ArrayBuffer) {
  const folder = join(app.getPath('pictures'), FOLDER),
    when = new Date().toLocaleString('sv').replaceAll(':', '.')
  await mkdir(folder, { recursive: true })
  saved = join(folder, `Drawing ${when}.png`)
  await writeFile(saved, Buffer.from(bytes))
}
export const showDrawing = () => {
  if (saved) shell.showItemInFolder(saved)
}
