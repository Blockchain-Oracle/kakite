// The notes of their calls, for an AI app on this Mac. The app itself keeps calls in its web storage, which only one
// program can open. So while this is on there's a copy beside it that `notes-server.ts` reads, and turning it off
// deletes the copy: then there is nothing to read.
import { appendFileSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import * as z from 'zod/mini'
import { type NotesLook, notesLook, type SharedCall, sharedCall } from '@app/core/mac/contract'

/** What starts this same app as something an AI app can ask, with no window. */
export const NOTES_FLAG = '--notes'
const MOST_LOOKS = 20
const ONLY_THEM = 0o600

const file = (name: string) => join(app.getPath('userData'), name)
const notes = () => file('notes-for-ai.json')
const looks = () => file('notes-looks.jsonl')

export function shareNotes(calls: SharedCall[]) {
  const half = `${notes()}.new`
  writeFileSync(half, JSON.stringify(calls), { mode: ONLY_THEM })
  renameSync(half, notes())
}
export const stopSharing = () => rmSync(notes(), { force: true })

/** Undefined while it's switched off. */
export function sharedNotes(): SharedCall[] | undefined {
  try {
    return z.array(sharedCall).parse(JSON.parse(readFileSync(notes(), 'utf8')))
  } catch {
    return undefined
  }
}

export const writeLook = (look: NotesLook) => appendFileSync(looks(), `${JSON.stringify(look)}\n`, { mode: ONLY_THEM })

/** The newest first. */
export function notesLooks(): NotesLook[] {
  try {
    const lines = readFileSync(looks(), 'utf8').trim().split('\n').slice(-MOST_LOOKS)
    return lines.map((line) => notesLook.parse(JSON.parse(line))).toReversed()
  } catch {
    return []
  }
}

/** What people paste into their AI app, in the shape those apps share. */
export const notesSetup = () => {
  const args = app.isPackaged ? [NOTES_FLAG] : [app.getAppPath(), NOTES_FLAG]
  return JSON.stringify({ mcpServers: { kakite: { command: process.execPath, args } } }, null, 2)
}
