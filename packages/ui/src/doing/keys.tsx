'use client'

import type { ReactNode } from 'react'
import { useDevice } from '../frame/device'

export type Look = 'primary' | 'quiet'

/** The key that runs this task, where there is one. Whoever presses it presses the button it's on. */
export const RUNS = 'data-runs'
/** One of several. The key runs them all together, so it isn't printed on each. */
export const ONE = 'data-one'
/** It's done, so the key for all of them leaves it alone. */
export const RAN = 'data-ran'
export const runs = (look: Look, hasRun = false) => ({ [look === 'primary' ? RUNS : ONE]: '', ...(hasRun ? { [RAN]: '' } : {}) })
export const ActKey = () => {
  const { actKey } = useDevice()
  return actKey ? <kbd className="rounded-md border border-current/40 px-2 py-0.5 font-sans text-small font-medium">{actKey}</kbd> : null
}

/** Text links have room around them for a finger. The row reaches out by that much, so their words line up with everything above. */
export const KEY_ROW = '-mx-2 flex flex-wrap items-center gap-x-2 [&>.rounded-full]:ml-2'

type KeysProps = { look: Look; checked?: ReactNode; ways?: ReactNode; said?: ReactNode; children: ReactNode }

/**
 * What it can do, and right above it what just happened: that line has its room beforehand, so nothing moves under the finger that pressed.
 * On a phone the ways out come after, so what stays over the bar is only the key. One of several says it beside the key.
 */
export const Keys = ({ look, checked, ways, said, children }: KeysProps) =>
  look === 'quiet' ? (
    <div className={`${KEY_ROW} mt-4 gap-y-1`}>
      {children}
      <output className="flex flex-wrap items-center gap-x-2 px-2 text-body text-pretty">{said}</output>
    </div>
  ) : (
    <>
      {checked}
      <div className={`${KEY_ROW} gap-y-2 max-sm:contents sm:keys-stay`}>
        <div className="contents max-sm:keys-stay max-sm:-mx-2 max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-2 max-sm:gap-y-1 [&>.rounded-full]:ml-2">
          <output className="words-and-links min-h-8 w-full px-2 pb-1 text-body text-pretty">{said}</output>
          {children}
        </div>
        {ways}
      </div>
    </>
  )
