import { useSyncExternalStore } from 'react'
import type { Way } from '@app/core/constants/calls'

type Keep = 'session' | 'device'

const listeners = new Set<() => void>()
// Used when storage is switched off: it still works, it just forgets.
const forgetful = new Map<string, string>()

const storageFor = (keep: Keep) => (keep === 'session' ? sessionStorage : localStorage)
const read = (keep: Keep, key: string) => {
  try {
    return storageFor(keep).getItem(key) ?? ''
  } catch {
    return forgetful.get(key) ?? ''
  }
}
const write = (keep: Keep, key: string, text: string) => {
  try {
    storageFor(keep).setItem(key, text)
  } catch {
    forgetful.set(key, text)
  }
  for (const listener of listeners) listener()
}
const listen = (listener: () => void) => {
  listeners.add(listener)
  // What's kept on the device can be changed in another window.
  addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    removeEventListener('storage', listener)
  }
}
/** Storage is switched off, or full. */
export const isForgetful = () => forgetful.size > 0
/** What's there this moment, for something that happens before the next picture is drawn. */
export const keptNow = read
export const keepNow = write

const onTheServer = () => ''

/** Text that survives a reload, on this device only. */
export function useKept(keep: Keep, key: string) {
  const text = useSyncExternalStore(listen, () => read(keep, key), onTheServer)
  return [text, (next: string) => write(keep, key, next)] as const
}

/** On unless they switched it off. */
export const KEEPING = 'keeping'
export const isKeeping = () => read('device', KEEPING) !== 'no'

/** The language it's written in, if that isn't English. */
export const WRITE_IN = 'write-in'

/** They were shown once how to have it on their phone. */
export const PHONE_SHOWN = 'phone-shown'

/** They changed a card's words or used one, so they know how. */
export const CARD_SEEN = 'card-seen'

/** They have signed or put something away here, so our example no longer waits for them. */
export const BEGUN = 'begun'
/** "on" or "off" for as long as this visit lasts. */
export const EXAMPLE = 'example'

/** The words on the signing page. */
export const PAGE = 'page'

/** The letter being read to them, and whether what they sign now is about it. */
export const LETTER = 'letter'
export const ANSWERING = 'answering'

/** They have read where their video goes. */
export const FACTS_READ = 'camera-facts-read'
/** The same for the sound of a call. */
const SOUND_FACTS_READ = 'sound-facts-read'
/** And for a video's, which says less: nobody in it has to be told, and no notes are written by themselves. */
const VIDEO_FACTS_READ = 'video-facts-read'

/** What they've agreed to already, before anything listens. */
export function useSoundFacts() {
  const [sound, setSound] = useKept('device', SOUND_FACTS_READ)
  const [video, setVideo] = useKept('device', VIDEO_FACTS_READ)
  return {
    // Our own example has nobody in it, so there's nothing to agree to.
    isRead: (way: Way) => way === 'example' || sound !== '' || (way === 'watch' && video !== ''),
    agree: (way: Way) => (way === 'watch' ? setVideo : setSound)('yes'),
  }
}
