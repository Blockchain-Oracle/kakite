// Everything that's done on this very device: what the computer does by itself, and what Kakite does with itself. A button, a signed order and our server all come in here, and none of them asks what kind of device it is.
import type { DeviceNow } from '@kakite/core/apps/reach'
import { Ability, isInAWindow, type DidHere, type With } from '@kakite/core/deeds/index'
import type { OnKakite } from '@kakite/core/deeds/kakite'
import { addressOf } from '@kakite/core/places'
import { lookNow, setLook } from './look.ts'
import { device } from './device.ts'
import { whichFrom } from './which-computer.ts'

type Own = { [Name in OnKakite]: (what: With<Name>) => Promise<DidHere> }
const PAGE: Record<With<'go'>['page'], string> = {
  home: 'Home',
  'in-person': 'In person',
  meetings: 'Meetings',
  library: 'Your Library',
  apps: 'Your apps',
  you: 'You',
}
const theme = (to: With<'look'>['theme']) =>
    ({ dark: 'Kakite is dark now.', light: 'Kakite is light now.', device: 'Kakite looks like this device now.' })[
      to ?? 'device'
    ],
  letters = (to: With<'look'>['letters']) =>
    to === 'bigger' ? 'Every letter in Kakite is bigger now.' : 'The letters are back to their usual size.'

export function newDeeds() {
  let goes: ((address: string) => void) | undefined
  const own: Own = {
    async go({ page }) {
      goes?.(addressOf(page))
      return { said: PAGE[page] }
    },
    async look(to) {
      const was = lookNow()
      setLook(to)
      return {
        said: [to.theme && theme(to.theme), to.letters && letters(to.letters)].filter(Boolean).join(' '),
        undo: {
          does: 'look',
          with: { ...(to.theme && { theme: was.theme }), ...(to.letters && { letters: was.letters }) },
        },
      }
    },
    async clock({ asks }) {
      const how = asks === 'time' ? ({ timeStyle: 'short' } as const) : ({ dateStyle: 'full' } as const)
      return { said: new Intl.DateTimeFormat(undefined, how).format(new Date()) }
    },
  }
  const does = (name: Ability) =>
    (own[name as OnKakite] ?? device().does?.with[name]) as
      | ((what: unknown, job: string) => Promise<DidHere>)
      | undefined
  return {
    /** How Kakite gets to one of its pages. In a tab that page goes there. The Mac opens its window, wherever it was said. */
    goesBy(way: NonNullable<typeof goes>) {
      goes ??= way
      return () => {
        if (goes === way) goes = undefined
      }
    },
    /** To any page of Kakite's own, by its address. */
    goTo: (address: string) => goes?.(address),
    does,
    /** What can be done from here, right now. `reachOf` is asked with this. */
    now(): DeviceNow {
      const { app, presses } = device()
      return {
        does: Ability.options.filter((name) =>
          isInAWindow(name) ? Boolean(presses) : name === 'go' ? goes : does(name),
        ),
        presses: Boolean(presses),
        macWould: app === 'web' && whichFrom(navigator.userAgent) === 'mac' && navigator.maxTouchPoints <= 1,
      }
    },
    /** The ones our server may ask for. It's told what time it is anyway, and what goes into a form is nobody else's business. */
    forJobs(): Ability[] {
      return this.now().does.filter((name) => name !== 'clock' && name !== 'fill_in')
    },
  }
}
export type Deeds = ReturnType<typeof newDeeds>
