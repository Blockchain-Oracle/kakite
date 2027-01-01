// The files Kakite made for them, in their own hands: opened, saved, printed, or given to another app on this device.
import { asFault, Fault } from '@kakite/core/faults'
import { type MadeFile, type ToFiles } from '@kakite/core/kept/file'
import { useQuery } from '@tanstack/react-query'
import { ask } from '../engine/ask.ts'
import { device } from '../engine/device.ts'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'

/** Picks one of several, throws one away, or brings it back. */
export function useToFiles() {
  const engine = useEngine(),
    person = useMe().data?.person?.id
  return async (asked: ToFiles) => {
    if (!person) throw new Fault('who-is-this')
    try {
      const { files } = await ask<{ files: MadeFile[] }>('/api/files', { method: 'POST', as: person, body: asked })
      engine.things.putNews(person, { files })
      return files
    } catch (error) {
      if (asFault(error).code === 'not-yours') await engine.things.lookAgain()
      throw asFault(error)
    }
  }
}

/* ---------- what they changed themselves ---------- */

/** Of the one on this computer. Looked at again whenever they come back to Kakite. */
export const useItsNow = ({ id }: MadeFile) => useQuery(useEngine().questions.fileNow(id)).data
/** They say if what lies there under its name is still this one. */
export function useSayIfItsTheirs() {
  const engine = useEngine()
  return async (id: string, isIt: boolean) => {
    await device().files?.isTheirs(id, isIt)
    await engine.asks.invalidateQueries({ queryKey: engine.questions.fileNow(id).queryKey })
  }
}
