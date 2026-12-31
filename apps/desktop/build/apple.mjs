// Apple looks at the app before anybody gets it, and its answer goes into the app itself: then it opens without a warning, also without internet.
// It's sent with the sign-in the App Store tool on this Mac has already (asc). Only release.sh asks for this.
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)
const asc = async (...what) => {
  const { stdout } = await run('asc', ['notarization', ...what, '--output', 'json'], {
    env: { ...process.env, ASC_UPLOAD_TIMEOUT: '30m' },
  })
  return stdout
}
/** The app is big, and a connection breaks. What only half arrived is nothing to Apple, so it's sent again from the start. */
const TRIES = 5,
  REST_MS = 5_000
/** Usually a few minutes. A new app's first time can take much longer. */
const ASKS_EVERY_MS = 15_000,
  WAITS_MS = 2 * 60 * 60_000

async function send(zip) {
  for (let tried = 1; ; tried++) {
    try {
      return /"id"\s*:\s*"([0-9a-f-]{36})"/.exec(await asc('submit', '--file', zip))[1]
    } catch (error) {
      console.log(
        `  • it didn’t arrive (${tried} of ${TRIES}): ${
          String(error.stderr ?? error)
            .replaceAll(/https?:\S+/g, '…')
            .trim()
            .split('\n')[0]
        }`,
      )
      if (tried === TRIES) throw new Error('It never got to Apple. Is the internet all right?', { cause: error })
      await wait(REST_MS)
    }
  }
}

async function answerTo(id) {
  for (const end = Date.now() + WAITS_MS; Date.now() < end; await wait(ASKS_EVERY_MS)) {
    // One question that gets lost changes nothing.
    const [, status] = /"status"\s*:\s*"([^"]+)"/.exec(await asc('status', '--id', id).catch(() => '')) ?? []
    if (status && status !== 'In Progress') return status
  }
  return 'still looking'
}

export default async function askApple({ appOutDir, packager }) {
  if (process.env.ASK_APPLE !== 'true') return
  const app = join(appOutDir, `${packager.appInfo.productFilename}.app`),
    aside = await mkdtemp(join(tmpdir(), 'kakite-')),
    zip = join(aside, 'Kakite.zip')
  try {
    await run('ditto', ['-c', '-k', '--keepParent', app, zip])
    const id = await send(zip)
    console.log(`  • Apple is looking at it: ${id}`)
    const says = await answerTo(id)
    if (says !== 'Accepted') throw new Error(`Apple says: ${says}. Why: asc notarization log --fetch --id ${id}`)
    await run('xcrun', ['stapler', 'staple', app])
  } finally {
    await rm(aside, { recursive: true, force: true })
  }
}
