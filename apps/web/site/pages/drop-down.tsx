'use client'

import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Cutout } from '@app/ui/signed/cutout'
import { Signer } from '@app/ui/signed/signer'
import { Marked } from '../landing/desk'
import { appIcon, filmOf, PEOPLE } from '../landing/films'
import { type Beat, LESS_MOVEMENT, signIt, useMedia, useShow, useWatching, wait } from '../landing/show'
import { Written } from '../landing/written'

const START_MS = 900
const DROP_MS = 420
const CHECK_MS = 1_400
const WRITING_MS = 620
const READ_MS = 1_900
const FILM = 'thursday'
const REPLY = 'I [can’t] come [tomorrow]. Can we meet on [Thursday]?'

type DropDownProps = { signer: string; reply: string; keys: readonly [string, string]; press: string; again: string; children: ReactNode; below: ReactNode }

/**
 * The Mac app, working on this page: the header is the top of the screen, and the camera drops out of it.
 * It runs once by itself. After that the two keys start it, the real ones or the ones drawn here.
 */
export function DropDown({ signer: label, reply, keys, press, again, children, below }: DropDownProps) {
  const [beat, setBeat] = useState<Beat>('still')
  const [isAway, setIsAway] = useState(true)
  const [runs, setRuns] = useState(1)
  const [isDown, setIsDown] = useState(false)
  const [signer, setSigner] = useState<Cutout | null>()
  const line = useRef<HTMLDivElement>(null)
  const wantsLess = useMedia(LESS_MOVEMENT)
  const isWatching = useWatching()
  const isRunning = beat === 'said' || beat === 'signing' || beat === 'checking' || beat === 'writing'

  useEffect(() => signer?.prepare(filmOf(FILM)), [signer])

  useShow(
    isWatching && signer !== undefined && !(wantsLess && runs === 1),
    String(runs),
    async (signal, run) => {
      setBeat('said')
      setIsAway(true)
      if (run === '1') await wait(START_MS, signal)
      signer?.rest(PEOPLE.you.rest)
      setIsAway(false)
      await wait(DROP_MS, signal)
      setBeat('signing')
      await signIt(signer ?? null, FILM, signal, line.current)
      if (signal.aborted) return
      signer?.rest(PEOPLE.you.rest)
      setBeat('checking')
      await wait(CHECK_MS, signal)
      setIsAway(true)
      setBeat('writing')
      await wait(WRITING_MS, signal)
      setBeat('written')
      await wait(READ_MS, signal)
      // Ready for the next sentence.
      if (!signal.aborted) setIsAway(false)
    },
    () => {
      signer?.pause()
      setBeat('still')
      setIsAway(true)
    },
  )

  const start = useEffectEvent(() => {
    if (!isRunning) setRuns(runs + 1)
  })
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || !event.altKey || event.metaKey || event.ctrlKey) return
      event.preventDefault()
      if (event.repeat) return
      setIsDown(true)
      start()
    }
    const up = () => setIsDown(false)
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    return () => {
      removeEventListener('keydown', down)
      removeEventListener('keyup', up)
    }
  }, [])

  return (
    <div className="drop studio">
      <div className="drop-grid">
        <div className="drop-words">
          {children}
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
            <button type="button" className="drop-keys" data-down={isDown || isRunning} onClick={start}>
              {keys.map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
              <span className="sr-only">{press}</span>
            </button>
            <p aria-hidden className="max-w-[12em] text-body font-medium">
              {runs > 1 || beat === 'written' ? again : press}
            </p>
          </div>
          {below}
        </div>
        <div className="drop-scene">
          <div className="drop-slot" aria-hidden />
          <div className="drop-panel" data-away={isAway && !(wantsLess && beat === 'still')}>
            <Signer still={PEOPLE.you.still} label={label} eager onReady={setSigner} />
          </div>
          <div className="drop-mail">
            <p className="flex items-center gap-2.5 text-body" lang="en">
              <img src={appIcon('gmail')} alt="Gmail" width={22} height={22} className="size-[1.375rem]" />
              <strong className="font-semibold">Sam Rivera</strong>
            </p>
            <p className="mt-1.5 text-reading" lang="en">
              Can you come in tomorrow?
            </p>
            <div className="drop-reply">
              <p className="text-small text-ink-quiet">{reply}</p>
              <Written film={FILM} beat={beat} line={line}>
                <Marked text={REPLY} />
              </Written>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
