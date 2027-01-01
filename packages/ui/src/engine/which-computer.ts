// What somebody is reading this on. The app is only for some computers, and nobody should find that out after the download.
import { OLDEST_MAC } from '@kakite/core/device/mac-app'

/** `mac-intel` and `mac-old` can't open the app. */
export type Which = 'mac' | 'mac-intel' | 'mac-old' | 'windows' | 'phone' | 'other'

/** From what every browser says about itself. It never says which chip a Mac has. */
export function whichFrom(agent: string): Which {
  if (/iPhone|iPad|Android/.test(agent)) return 'phone'
  if (agent.includes('Macintosh')) return 'mac'
  return agent.includes('Windows') ? 'windows' : 'other'
}

type Told = { architecture?: string; platformVersion?: string }
type More = Navigator & { userAgentData?: { getHighEntropyValues: (what: string[]) => Promise<Told> } }

/** Asked in the browser, because only there it can be found out. When it can't, it stays a Mac, and the page says what it needs. */
export async function lookCloser(first: Which): Promise<Which> {
  if (first !== 'mac') return first
  // An iPad says it's a Mac. No Mac can be touched.
  if (navigator.maxTouchPoints > 1) return 'phone'
  const told = await (navigator as More).userAgentData
    ?.getHighEntropyValues(['architecture', 'platformVersion'])
    .catch(() => undefined)
  if (told?.architecture) {
    if (told.architecture !== 'arm') return 'mac-intel'
    const [big = 0, small = 0] = (told.platformVersion ?? '').split('.').map(Number)
    return big && (big < OLDEST_MAC.big || (big === OLDEST_MAC.big && small < OLDEST_MAC.small)) ? 'mac-old' : 'mac'
  }
  // Safari and Firefox don't tell. Apple's own chips can read this kind of picture, and no Intel Mac can.
  const draws = document.createElement('canvas').getContext('webgl')
  return !draws || draws.getSupportedExtensions()?.includes('WEBGL_compressed_texture_etc') ? 'mac' : 'mac-intel'
}
