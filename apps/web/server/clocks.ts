// What the web program does by itself, on a clock. Everything else like it is in the live program.
import { canBeDownloaded } from '@kakite/server/mac-app'
import { dropOldFilms } from '@kakite/server/signing'
import { writeDown } from './trouble.ts'

/** A film may stay ten minutes, and we say so. */
const DROP_FILMS_EVERY_MS = 60_000

/** The old Kakite's download was broken for days, and nobody knew. */
const TRY_DOWNLOAD_EVERY_MS = 3_600_000

const drop = () => dropOldFilms().catch((error) => console.error('couldn’t drop old films', error?.code))
setInterval(drop, DROP_FILMS_EVERY_MS).unref()

const download = async () => {
  if (!(await canBeDownloaded().catch(() => false)))
    await writeDown('kakite', Object.assign(new Error('no download'), { name: 'MacAppCantBeDownloaded' }))
}
setInterval(download, TRY_DOWNLOAD_EVERY_MS).unref()
