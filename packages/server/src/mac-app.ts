// Which Mac app is given out. Its files lie with our live program, and can move to another place without anybody noticing: this is the only thing that knows where.
import { fileOf, MAC_DOWNLOAD, NEWEST, VERSION, type MacApp } from '@kakite/core/device/mac-app'
import { z } from 'zod'
import { env } from './env.ts'

const ANSWERS_WITHIN_MS = 4_000,
  ASK_AGAIN_AFTER_MS = 20_000

const shape = z.object({
  version: z.string().regex(VERSION),
  at: z.string(),
  bytes: z.number().positive(),
  zip: z.object({ bytes: z.number().positive(), sha256: z.string().length(64) }),
})

let last: { at: number; found: Promise<MacApp | undefined> } | undefined
/** Undefined when there's none, or when it can't be reached: then nobody is sent to a download that isn't there. */
export const newestMac = () =>
  (last && Date.now() - last.at < ASK_AGAIN_AFTER_MS ? last : (last = { at: Date.now(), found: find() })).found
async function find() {
  try {
    return shape.parse(
      await (
        await fetch(`${env.downloadsAddress}/${NEWEST}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(ANSWERS_WITHIN_MS),
        })
      ).json(),
    )
  } catch {
    return undefined
  }
}

export const downloadOf = ({ version }: MacApp) => `${env.downloadsAddress}/${fileOf(version, 'dmg')}`
/** The way the Mac's own updater wants to be told. It never goes back to an older version, whatever is named here. */
export const toldToMacs = ({ version, at, zip: { bytes, sha256 } }: MacApp) => ({
  currentRelease: version,
  releases: [
    {
      version,
      updateTo: {
        version,
        name: version,
        pub_date: at,
        notes: '',
        url: `${env.downloadsAddress}/${fileOf(version, 'zip')}`,
        sha256,
        size: bytes,
      },
    },
  ],
})

let wasThere = false
/** The way somebody gets it, through our own front door, and the way a Kakite they have gets the next one. Broken, most people would never tell us. */
export async function canBeDownloaded(): Promise<boolean> {
  const newest = await newestMac()
  // On our own computers there may be none yet.
  if (!newest) return !wasThere && !env.address.startsWith('https:')
  wasThere = true
  const whole = await Promise.all([
    isWhole(env.address + MAC_DOWNLOAD, newest.bytes),
    isWhole(toldToMacs(newest).releases[0]!.updateTo.url, newest.zip.bytes),
  ])
  return whole.every(Boolean)
}
const isWhole = async (address: string, bytes: number) => {
  const answer = await fetch(address, {
    method: 'HEAD',
    cache: 'no-store',
    signal: AbortSignal.timeout(ANSWERS_WITHIN_MS),
  }).catch(() => undefined)
  return answer?.status === 200 && Number(answer.headers.get('content-length')) === bytes
}
