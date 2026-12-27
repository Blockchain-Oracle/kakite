'use client'

import { ArrowRight, Pause, Play } from 'lucide-react'
import Link from 'next/link'
import { type CSSProperties, useEffect, useEffectEvent, useRef, useState } from 'react'
import { MAC_RELEASE } from '@app/core/constants/mac-release'
import { Keys } from '@app/ui/components/keys'
import { buttonLook, textButtonLook } from '@app/ui/components/button'
import type { Cutout } from '@app/ui/signed/cutout'
import { Signer } from '@app/ui/signed/signer'
import { Composer } from './composer'
import { Desk, type DeskScene, JOB_FILM, signerOf } from './desk'
import { APP_ORDER, APPS, type AppId, appIcon, filmOf, FILMS, JOB_ORDER, type JobId, PEOPLE, type Person, secondsOf } from './films'
import { glide, onJobAsked, shown, standAt } from './guide'
import { type Beat, LESS_MOVEMENT, PINNED, signIt, useInView, useMedia, useShow, useWatching, wait } from './show'
import { followSteps, lengthOf, type Steps } from './steps'
import type { LandingWords } from './words'
import { Written } from './written'
import { followZoom, type Place } from './zoom'

const ASKED_MS = 350
const WRITING_MS = 460
const READ_MS = 1_500
/** Someone who only watches sees two apps before the page moves on. */
const APPS_FIRST = 2

/** On the Mac: the swipe to the next app, someone else taking her place, the look at the words, the finished result. */
const SWIPE_MS = 480
const SWAP_MS = 240
const CHECK_MS = 1_150
const DONE_MS = 1_000
const STEP_MS = 420

/** In screens of scrolling: the zoom comes before the first job on a wide screen, and next to nothing does on a phone. */
const FIRST_JOB = { pinned: 0.32, flowing: 0.08 }

const after = <T,>(list: readonly T[], one: T) => list[(list.indexOf(one) + 1) % list.length] as T

const isChecked = (job: JobId) => job === 'mail' || job === 'plan' || job === 'call' || job === 'family'
/** Roughly how long one job takes on the Mac, for the line that fills under its name. */
const jobMs = (job: JobId) =>
  SWIPE_MS + (signerOf(job) === 'reader' ? SWAP_MS * 2 : 0) + secondsOf(JOB_FILM[job]) * 1_000 + (isChecked(job) ? CHECK_MS : 0) + WRITING_MS + DONE_MS

type OpeningProps = { words: LandingWords; tryHref: string; downloadHref: string }

export function Opening({ words, tryHref, downloadHref }: OpeningProps) {
  const { hero, mac } = words
  const section = useRef<HTMLElement>(null)
  const run = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLUListElement>(null)
  const steps = useRef<Steps>(undefined)
  /** Who stands under the Mac's camera now. */
  const standing = useRef<Person>('you')
  const heroLine = useRef<HTMLDivElement>(null)
  const deskLine = useRef<HTMLDivElement>(null)

  const isPinned = useMedia(PINNED)
  const wantsLess = useMedia(LESS_MOVEMENT)
  const isWatching = useWatching()
  const [isPaused, setIsPaused] = useState(false)
  const [place, setPlace] = useState<Place>('front')
  const [heroBox, heroInView] = useInView(0.35)
  const [macBox, macInView] = useInView(0.45)

  const [signer, setSigner] = useState<Cutout | null>()
  const [macSigner, setMacSigner] = useState<Cutout | null>()
  const deskSigner = isPinned ? signer : macSigner

  const [picked, setPicked] = useState<{ app: AppId; times: number }>({ app: 'gmail', times: 0 })
  const [front, setFront] = useState<{ app: AppId; beat: Beat }>({ app: 'gmail', beat: 'still' })
  const [edits, setEdits] = useState<Partial<Record<AppId, string>>>({})
  const [job, setJob] = useState<JobId>('mail')
  /** Counts the jobs someone picked by hand, so picking the same one starts it again. */
  const [picks, setPicks] = useState(0)
  const [desk, setDesk] = useState<DeskScene>({ job: 'mail', beat: 'still' })
  const [isRunning, setIsRunning] = useState(false)
  const [isAway, setIsAway] = useState(false)

  useEffect(() => {
    if (!isPinned || !section.current) return
    return followZoom(section.current, setPlace)
  }, [isPinned])

  useEffect(() => {
    // Someone who asked for less movement presses the jobs instead of scrolling through them.
    if (wantsLess) return
    const track = isPinned ? section.current : run.current
    const stage = track?.querySelector<HTMLElement>(isPinned ? '.opening-stage' : '.story-stage')
    if (!track || !stage) return
    const now = followSteps(track, stage, isPinned ? FIRST_JOB.pinned : FIRST_JOB.flowing, JOB_ORDER.length, (n) => setJob(JOB_ORDER[n] ?? 'mail'))
    steps.current = now
    if (now) standAt.how = () => now.topOf(0)
    return () => {
      now?.stop()
      steps.current = undefined
      delete standAt.how
    }
  }, [isPinned, wantsLess])

  /** The page scrolls to a job rather than the Mac jumping to it, so the next turn of the wheel carries on from there. */
  const goToJob = (next: JobId) => {
    const top = steps.current?.topOf(JOB_ORDER.indexOf(next))
    if (top === undefined) setJob(next)
    else if (Math.abs(top - scrollY) > innerHeight * 3) scrollTo({ top, behavior: 'instant' })
    else glide(top, STEP_MS)
  }

  const mayMove = isWatching && !isPaused
  const frontOn = mayMove && (isPinned ? place === 'front' && heroInView : heroInView) && !(wantsLess && picked.times === 0)
  const deskOn = mayMove && macInView && (!isPinned || place === 'mac') && !(wantsLess && picks === 0)

  useShow(
    frontOn && signer !== undefined,
    `${picked.app}-${picked.times}`,
    async (signal) => {
      if (signer === undefined) return
      let app = picked.app
      let seen = 0
      do {
        setFront({ app, beat: 'said' })
        heroLine.current?.style.setProperty('--drawn', '0')
        signer?.rest(PEOPLE.you.rest)
        signer?.prepare(filmOf(APPS[app].film))
        await wait(ASKED_MS, signal)
        setFront({ app, beat: 'signing' })
        await signIt(signer, APPS[app].film, signal, heroLine.current)
        if (signal.aborted) return
        signer?.rest(PEOPLE.you.rest)
        setFront({ app, beat: 'writing' })
        await wait(WRITING_MS, signal)
        setFront({ app, beat: 'written' })
        await wait(READ_MS, signal)
        app = after(APP_ORDER, app)
        if (++seen >= APPS_FIRST) shown('start')
      } while (picked.times === 0)
    },
    () => {
      setFront((last) => (last.beat === 'still' ? last : { ...last, beat: 'written' }))
      signer?.rest(PEOPLE.you.rest)
    },
  )

  useShow(
    deskOn && deskSigner !== undefined,
    `${job}-${picks}`,
    async (signal) => {
      if (deskSigner === undefined) return
      const film = JOB_FILM[job]
      const who = signerOf(job)
      const scene = (beat: Beat) => setDesk({ job, beat })
      deskLine.current?.style.setProperty('--drawn', '0')
      scene('said')
      setIsRunning(true)
      deskSigner?.prepare(filmOf(film))
      if (standing.current === who) deskSigner?.rest(PEOPLE[who].rest)
      else {
        // Whoever was there goes up behind the camera, and the other one comes down.
        setIsAway(true)
        await wait(SWAP_MS, signal)
        standing.current = who
        deskSigner?.rest(PEOPLE[who].rest)
        await wait(SWAP_MS, signal)
        setIsAway(false)
      }
      await wait(SWIPE_MS, signal)
      scene('signing')
      await signIt(deskSigner, film, signal, deskLine.current)
      if (signal.aborted) return
      deskSigner?.rest(PEOPLE[who].rest)
      if (isChecked(job)) {
        scene('checking')
        await wait(CHECK_MS, signal)
      }
      scene('writing')
      await wait(WRITING_MS, signal)
      scene('written')
      await wait(DONE_MS, signal)
      if (job === JOB_ORDER.at(-1)) shown('how')
      else if (steps.current ? steps.current.isHolding() : !wantsLess) goToJob(after(JOB_ORDER, job))
    },
    () => {
      setIsAway(false)
      setIsRunning(false)
      setDesk((last) => ({ ...last, beat: 'written' }))
    },
  )

  // Where the jobs are one long row, the one that's on stays in the middle.
  useEffect(() => {
    const row = strip.current
    const name = row?.children[JOB_ORDER.indexOf(job)] as HTMLElement | undefined
    if (!row || !name || row.scrollWidth <= row.clientWidth) return
    row.scrollTo({ left: name.offsetLeft - (row.clientWidth - name.offsetWidth) / 2, behavior: wantsLess ? 'instant' : 'smooth' })
  }, [job, wantsLess])

  // Nothing is drawn while nobody can see it.
  const heroSeen = mayMove && (isPinned || heroInView)
  useEffect(() => {
    if (!heroSeen) signer?.pause()
    else if (!wantsLess) signer?.rest(PEOPLE[standing.current].rest)
  }, [heroSeen, signer, wantsLess])
  const macSeen = mayMove && macInView
  useEffect(() => {
    if (!macSeen) macSigner?.pause()
  }, [macSeen, macSigner])

  const pickApp = (app: AppId) => {
    setIsPaused(false)
    setPicked(({ times }) => ({ app, times: times + 1 }))
  }
  const pickJob = (next: JobId) => {
    setIsPaused(false)
    setPicks((times) => times + 1)
    goToJob(next)
  }
  /** Someone moving through the page with the keyboard gets here before the scroll does. */
  const comeToMac = () => {
    if (isPinned && place !== 'mac') scrollTo({ top: steps.current?.topOf(0), behavior: 'instant' })
  }
  const answerAsk = useEffectEvent(pickJob)
  useEffect(() => onJobAsked((next) => answerAsk(next)), [])

  const film = APPS[front.app].film
  // The Mac swipes as soon as the scroll says so, whatever its show was doing.
  const scene: DeskScene = desk.job === job ? desk : { job, beat: deskOn ? 'said' : 'written' }
  const lengths = { '--first': FIRST_JOB.pinned, '--pinned-run': lengthOf(FIRST_JOB.pinned, JOB_ORDER.length), '--flowing-run': lengthOf(FIRST_JOB.flowing, JOB_ORDER.length) } as CSSProperties
  return (
    <section ref={section} id="start" className="opening" data-place-now={place} data-job={job} style={lengths}>
      <span id="how" className="opening-anchor" />
      <div data-zoom="stage" className="opening-stage">
        <div className="first-screen">
        <div className="opening-front studio">
          <div className="hero-ridges" aria-hidden />
        </div>
        <div data-goes-to="notch" data-stretches className="notch-twin" aria-hidden />
        <div className="hero" inert={isPinned && place !== 'front'}>
          <div className="hero-lead">
            <h1 className="text-hero font-[640]">
              <span className="whitespace-nowrap">
                {hero.you}{' '}
                <span className="relative">
                  {hero.sign}
                  <svg viewBox="0 0 64 64" aria-hidden className="hero-strokes">
                    <path d="M10 34C14 28 18 14 17 8M24 42C34 30 44 22 51 19M33 56Q47 51 58 53" />
                  </svg>
                </span>
              </span>
              <br />
              <span className="whitespace-nowrap">Kakite {hero.types}</span>
            </h1>
            <p className="mt-4 max-w-[21em] sm:mt-7 text-lead text-pretty text-ink-quiet">{hero.body}</p>
            <div className="mt-6 flex flex-wrap gap-3 sm:mt-9">
              <Link href={tryHref} className={`${buttonLook.primary} min-h-14 max-sm:px-5 sm:text-[1.125rem]`}>
                {words.start} <ArrowRight aria-hidden className="size-5" />
              </Link>
              <Link href={`${tryHref}#example`} className={`${buttonLook.quiet} min-h-14 max-sm:px-5 sm:text-[1.125rem]`}>
                {words.example}
              </Link>
            </div>
          </div>

          <div ref={heroBox} className="hero-stage">
            <div data-goes-to="panel" className="hero-signer">
              <div className="hang" data-away={isPinned && isAway}>
                <Signer still={PEOPLE.you.still} label={hero.signer} eager onReady={setSigner} />
              </div>
            </div>
            <div role="group" aria-label={hero.pick} className="contents">
              {APP_ORDER.map((app) => (
                <button
                  key={app}
                  type="button"
                  data-goes-to={`dock-${app}`}
                  data-from="0.12"
                  className={`appkey appkey-${app}`}
                  aria-pressed={front.app === app}
                  onClick={() => pickApp(app)}
                >
                  <span className="appkey-cap">
                    <img src={appIcon(app)} alt={APPS[app].name} width={60} height={60} />
                  </span>
                </button>
              ))}
            </div>
            <div data-goes-to="window" className="hero-card">
              <div key={front.app} className="hero-card-in">
                <Composer app={front.app} words={hero}>
                  <Written film={film} beat={front.beat} line={heroLine} className="hero-words">
                    <span
                      role="textbox"
                      tabIndex={0}
                      aria-label={hero.edit}
                      contentEditable="plaintext-only"
                      suppressContentEditableWarning
                      spellCheck={false}
                      onFocus={() => setIsPaused(true)}
                      onBlur={(event) => setEdits({ ...edits, [front.app]: event.currentTarget.textContent ?? '' })}
                    >
                      {edits[front.app] ?? FILMS[film]}
                    </span>
                  </Written>
                </Composer>
              </div>
            </div>
            <p className="hero-credit">
              {hero.credit}
              <button type="button" onClick={() => setIsPaused(!isPaused)} aria-label={isPaused ? hero.resume : hero.pause} title={isPaused ? hero.resume : hero.pause}>
                {isPaused ? <Play aria-hidden /> : <Pause aria-hidden />}
              </button>
            </p>
          </div>
        </div>
        </div>

        <div className="story" onFocus={comeToMac}>
          <div className="story-words">
            <h2 className="text-section font-[640]">
              {mac.title[0]}
              <br />
              {mac.title[1]}
            </h2>
            <p className="mt-5 max-w-[24em] text-lead text-pretty text-ink-quiet">{mac.body}</p>
            <Keys keys={['⌥ Option', mac.space]} className="mt-5" />
          </div>
          <div ref={run} className="story-run">
            <div className="story-stage">
              <ul ref={strip} className="story-jobs">
                {JOB_ORDER.map((id) => (
                  <li key={id} data-now={job === id}>
                    <button type="button" aria-pressed={job === id} onClick={() => pickJob(id)}>
                      {mac.jobs[id]}
                      {job === id && isRunning && <span key={picks} className="story-fill" style={{ animationDuration: `${jobMs(id)}ms` }} />}
                    </button>
                    <p>{mac.notes[id]}</p>
                  </li>
                ))}
              </ul>
              <div ref={macBox} className="story-mac">
                <Desk scene={scene} words={mac} line={deskLine} isAway={isAway}>
                  {!isPinned && <Signer still={PEOPLE.you.still} label={hero.signer} onReady={setMacSigner} />}
                </Desk>
              </div>
              <p className="story-status">
                <button type="button" onClick={() => setIsPaused(!isPaused)} aria-label={isPaused ? hero.resume : hero.pause} title={isPaused ? hero.resume : hero.pause}>
                  {isPaused ? <Play aria-hidden /> : <Pause aria-hidden />}
                </button>
                {MAC_RELEASE ? (
                  <Link href={downloadHref} className={textButtonLook}>
                    {mac.get}
                  </Link>
                ) : (
                  mac.soon
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
