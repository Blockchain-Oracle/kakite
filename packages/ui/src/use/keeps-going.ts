// What goes on for as long as Kakite is open on this device, whatever it shows: it's kept up to date, what waits is sent, and what a job has to do right here is done.
// Only the page that holds the engine runs this, and only once.
import { useEffect } from 'react'
import { stopsForSignIn } from '../engine/kept/things.ts'
import { hearTabs } from '../engine/on-device.ts'
import { useFilms } from './films.ts'
import { useDoesHere } from './jobs.ts'
import { useMe, useWays } from './me.ts'
import { useEngine } from './provider.tsx'
import { useFindsLost } from './talks.ts'
import { useWaiting } from './things.ts'
import { useSaysWhatsDue } from './timers.ts'

export function KeepsGoing() {
  useKeepUpToDate()
  useDoesHere()
  useFindsLost()
  useOwnFilmsHere()
  useSaysWhatsDue()
  return null
}

/** After everything they're waiting for. */
const FETCHES_AFTER_MS = 2_000
/** Kakite's own lines, signed by the one they picked. */
function useOwnFilmsHere() {
  const { ownFilms } = useEngine(),
    { signer } = useWays()
  useEffect(() => {
    const soon = setTimeout(() => void ownFilms.bring(signer), FETCHES_AFTER_MS)
    return () => clearTimeout(soon)
  }, [ownFilms, signer])
}

function useKeepUpToDate() {
  const engine = useEngine(),
    person = useMe().data?.person?.id,
    some = useWaiting().some((one) => !one.stuck),
    films = useFilms().some((one) => one.words === undefined && !one.stuck)

  useEffect(
    () =>
      engine.live.whenBack(() => {
        void engine.me
          .askAgain()
          .then(() => engine.things.lookAgain())
          .catch(() => {})
      }),
    [engine],
  )
  useEffect(
    () =>
      hearTabs((news) => {
        if (news === 'reviews') return void engine.reviews.look()
        if (news === 'person') void engine.me.askAgain().catch(() => {})
        void engine.things.lookAtWaiting()
        void engine.films.look()
        void engine.wishes.look()
        void engine.things.lookAgain()
      }),
    [engine],
  )
  useEffect(() => {
    if (!some) return
    return engine.live.keepsTrying(() =>
      engine.things.send().then(
        () => 'done' as const,
        (error) => (stopsForSignIn(error) ? 'done' : 'again'),
      ),
    )
    // Again when somebody signs in: that's what it may have been waiting for.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [engine, some, person])
  useEffect(() => {
    if (!films) return
    return engine.live.keepsTrying(() =>
      engine.films.readAll(person).then(
        () => 'done' as const,
        () => 'again',
      ),
    )
  }, [engine, films, person])
  useEffect(() => (person ? engine.live.opensLine(person) : undefined), [engine, person])
}
