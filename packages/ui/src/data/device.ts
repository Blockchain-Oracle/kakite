// What's kept on this device. When it's full, or doesn't allow it, it's kept while the page is open, and no longer.
import * as idb from 'idb-keyval'

/** The copy of what the server has, so the app opens at once. */
export const COPY = 'copy'

/** What this device wouldn't keep. From then on this is the newest, until the page closes. */
const memory = new Map<string, unknown>()

export async function read<T>(name: string): Promise<T | undefined> {
  if (memory.has(name)) return memory.get(name) as T | undefined
  try {
    return await idb.get<T>(name)
  } catch {
    return undefined
  }
}

/** Reads and writes in one go, so two open tabs can't undo each other. Says whether the device really kept it. */
export async function change<T>(name: string, to: (now: T | undefined) => T) {
  if (!memory.has(name)) {
    try {
      await idb.update<T>(name, to)
      return true
    } catch {
      /* no room, or a private window that doesn't allow it */
    }
  }
  memory.set(name, to(await read<T>(name)))
  return false
}

export async function forget(name: string) {
  memory.delete(name)
  try {
    await idb.del(name)
  } catch {
    /* it was only in memory */
  }
}

const CHANNEL = 'kakite'

/** What another open tab can hear: something here is waiting to be sent or read, or somebody signed in or out. */
export type TabNews = 'waiting' | 'films' | 'wishes' | 'reviews' | 'person'

export function tellTabs(news: TabNews) {
  const channel = new BroadcastChannel(CHANNEL)
  channel.postMessage(news)
  channel.close()
}
export function hearTabs(heard: (news: TabNews) => void) {
  const channel = new BroadcastChannel(CHANNEL)
  channel.addEventListener('message', ({ data }) => heard(data))
  return () => channel.close()
}
