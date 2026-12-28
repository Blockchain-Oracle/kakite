// What the web program does by itself, on a clock. Everything else like it is in the live program.
import { dropOldFilms } from '@kakite/server/signing'

/** A film may stay ten minutes, and we say so. */
const DROP_FILMS_EVERY_MS = 60_000

const drop = () => dropOldFilms().catch((error) => console.error('couldn’t drop old films', error?.code))
setInterval(drop, DROP_FILMS_EVERY_MS).unref()
