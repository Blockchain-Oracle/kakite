// Hands words to any app on this device, the way the device itself does it. Which apps there are is nobody's list of ours. They press Send there.
import { device } from './this-device.ts'

/** `perhaps`: it was opened, and nobody tells us what they did there. `press`: a browser only opens it after a press, and they signed. */
export type Gave = 'given' | 'closed' | 'perhaps' | 'press'

export const hasShare = () => Boolean(device().share) || 'share' in navigator
/** Windows says "done" as soon as its list is open, whatever they pick there. */
const saysTooEarly = () => navigator.userAgent.includes('Windows')

function byEmail(words: string): Gave {
  location.href = `mailto:?body=${encodeURIComponent(words)}`
  return 'perhaps'
}

export async function giveOut(words: string): Promise<Gave> {
  if (device().share) return shareText(words)
  return shareText(words).catch(() => byEmail(words))
}

/** A preview already offers Copy. Never open a different app after a failed share. */
export async function shareText(words: string): Promise<Gave> {
  const { share } = device()
  if (share) { await share(words); return 'perhaps' }
  if (!hasShare()) throw new Error('Sharing isn’t available')
  try {
    await navigator.share({ text: words })
    return saysTooEarly() ? 'perhaps' : 'given'
  } catch (error) {
    const { name } = error as Error
    if (name === 'AbortError') return 'closed'
    if (name === 'NotAllowedError' && !navigator.userActivation?.isActive) return 'press'
    throw error
  }
}

/** A file, to any app that takes it. A browser only gives on the kinds it knows, so ask it first. */
export async function giveToApps(file: File): Promise<Gave> {
  try {
    await navigator.share({ files: [file] })
    return saysTooEarly() ? 'perhaps' : 'given'
  } catch (error) {
    const { name } = error as Error
    if (name === 'AbortError') return 'closed'
    if (name === 'NotAllowedError' && !navigator.userActivation?.isActive) return 'press'
    throw error
  }
}
export const canGiveToApps = (file: File) => { try { return navigator.canShare?.({ files: [file] }) ?? false } catch { return false } }
