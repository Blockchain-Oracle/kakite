// Your words go into a box in another app: which one you click, and taking them out again.
import { app } from 'electron'
import { randomUUID } from 'node:crypto'
import type { Asked } from '../contract.ts'
import { kept } from './kept.ts'
import { checkInsertion, clickedBox, focusNow, hearClicks, mayType, putWords, reviseInsertion } from './mac.ts'
import { never } from './never.ts'
import { isNow, its, locked } from './now.ts'
import { comeDown, tellOver } from './over.ts'
import { offers } from './start.ts'
import { secure } from './stops.ts'
import { kakiteWindow, openWindow } from './window.ts'

/** After a click the other app needs a moment to move its cursor. */
const CLICK_SETTLES_MS = 180
type PlacedResult = 'in' | 'unseen' | 'undone'
let placed: { id: string; finishDraft: (result: PlacedResult) => void } | undefined
const RECEIPT_LIMIT_MS = 40_000

// Only mark the draft after the opportunity to undo it.
function untilUndoCloses(id: string) {
  return new Promise<PlacedResult>((resolve) => {
    const timer = setTimeout(() => finishDraft('in'), RECEIPT_LIMIT_MS)
    function finishDraft(result: PlacedResult) {
      if (placed?.id === id) placed = undefined
      clearTimeout(timer)
      resolve(result)
    }
    placed = { id, finishDraft }
  })
}

const CHOOSE_BOX_MS = 20_000
type Chosen = { target: string; app: string }
let boxChoice: { finish: (destination?: Chosen) => void } | undefined
export function cancelChoice() {
  boxChoice?.finish()
}

// A frontmost window is not consent to paste into it. Nothing is written
// until a new click hits an actual, empty-selection editor in that app.
function chooseBox(): Promise<Chosen | undefined> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => finish(), CHOOSE_BOX_MS)
    function finish(destination?: Chosen) {
      if (boxChoice?.finish !== finish) return
      clearTimeout(timer)
      boxChoice = undefined
      ++its.clickId
      if (!its.needsBox) void hearClicks(false)
      resolve(destination)
    }
    boxChoice = { finish }
    void hearClicks(true, true).catch(() => finish())
  })
}

/** What was put in is taken out again, or is another version now. */
export async function revises(
  ...[id, nextId, replacement]: Parameters<Asked['reviseInsertion']>
): Promise<ReturnType<Asked['reviseInsertion']>> {
  const draft = placed?.id === id && its.now === 'there' && replacement === undefined ? placed : undefined
  // Pressed by them, so it's also done while others may be watching.
  if (locked() || !kept().types || (!draft && its.now !== 'signing')) return 'changed'
  if (draft) placed = undefined
  const result = await reviseInsertion(id, never(), nextId, replacement).catch(() => 'uncertain' as const)
  draft?.finishDraft(result === 'removed' ? 'undone' : 'unseen')
  return result
}

/** Words from Kakite's window into the box they click next. */
export async function putInBox(words: string): Promise<ReturnType<Asked['putInBox']>> {
  const window = kakiteWindow(),
    started = its.revoked
  if (placed || boxChoice || !window || its.now !== 'away' || !words.trim() || locked() || !(await canType()))
    return 'out'
  const top = await comeDown()
  if (started !== its.revoked || !kept().types || placed || boxChoice || locked() || its.now !== 'away') return 'out'
  if (!window.isFocused()) {
    openWindow()
    return 'activate'
  }
  offers.clear()
  app.hide()
  tellOver('chooseBox', { top, missed: false })
  const at = await chooseBox()
  if (started !== its.revoked) return 'out'
  if (locked() || !isNow('there') || !kept().types || !at) {
    if (!locked() && !isNow('signing')) {
      tellOver('boxClosed', null)
      openWindow()
    }
    return 'out'
  }
  tellOver('putting', null)
  const mine = its.watching,
    id = randomUUID()
  const landed = await putWords(words, 'here', undefined, at.target, { id, never: never() }).catch(
    () => 'unseen' as const,
  )
  if (mine !== its.watching || locked() || !kept().types) return 'out'
  if (landed === 'in' && (await checkInsertion(id, never()).catch(() => null))) {
    if (mine !== its.watching || locked()) return 'out'
    const outcome = untilUndoCloses(id)
    tellOver('placed', { id, top, app: at.app })
    return outcome
  }
  tellOver('boxClosed', null)
  openWindow()
  return landed === 'in' || landed === 'unseen' ? 'unseen' : 'out'
}

/** They chose nothing after all, and what went in can't be taken back from here any more. */
export function nothingPlaced(result: PlacedResult) {
  cancelChoice()
  placed?.finishDraft(result)
}
export const isChoosing = () => Boolean(boxChoice)

export async function clicked() {
  if (its.isOnKakite) return
  const mine = its.watching,
    id = ++its.clickId,
    picking = boxChoice
  await new Promise((settled) => {
    setTimeout(settled, CLICK_SETTLES_MS)
  })
  if (id !== its.clickId || mine !== its.watching || locked()) return
  if (picking) {
    const field = await clickedBox(mayRead()).catch(() => undefined)
    if (id !== its.clickId || mine !== its.watching || locked() || picking !== boxChoice) return
    if (field?.cursor === 'password') return secure('password')
    if (field?.target && field.name && field.cursor === 'box') picking.finish({ target: field.target, app: field.name })
    else {
      const top = await comeDown()
      if (id === its.clickId && mine === its.watching && !locked() && picking === boxChoice)
        tellOver('chooseBox', { top, missed: true })
    }
    return
  }
  const focus = await (its.needsBox ? clickedBox(mayRead()) : focusNow(kept().types)).catch(() => undefined)
  if (id !== its.clickId || mine !== its.watching || locked()) return
  if (!focus || focus.cursor === 'password') return secure(focus && 'password')
  tellOver('click', focus)
}

/** Before they've let it write for them, nothing of theirs is read. */
export const mayRead = () => (kept().types ? never() : null)

/** They want it, and the Mac lets it. The Mac isn't asked before they want it. */
export const canType = async () => kept().types && mayType(process.pid)
