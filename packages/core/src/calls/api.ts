// Our own server's routes for a call, as the two apps call them.
import type { Voice } from '../constants/calls'
import { type Call, asJson, ask, send } from '../signing/ask'
import { leftToday } from '../signing/left'
import { type CallReport, type Notes, type NotesRequest, callAllowance, callPass, notes } from './contract'

export async function getCallPass({ hint, ...call }: Call & { hint?: string }) {
  const pass = await ask(callPass, '/api/calls/pass', { ...call, ...asJson({ hint }) })
  leftToday.set(pass.left)
  return pass
}

export async function reportCall({ id, base, ...report }: Call & { id: string } & CallReport) {
  // Still sent if the page is closing.
  const now = await ask(callAllowance, `/api/calls/${id}`, { base, keepalive: true, ...asJson(report, 'PUT') })
  leftToday.set(now.left)
  return now
}

export const writeNotes = ({ lines, language, isWatched, ...call }: Call & NotesRequest): Promise<Notes> => ask(notes, '/api/calls/notes', { ...call, ...asJson({ lines, language, isWatched }) })

/** Their words, spoken. */
export const sayAloud = async ({ text, voice, ...call }: Call & { text: string; voice: Voice }) => (await send('/api/calls/speech', { ...call, ...asJson({ text, voice }) })).blob()
