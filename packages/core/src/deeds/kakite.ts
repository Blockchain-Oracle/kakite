// What Kakite does with itself: its own pages, how it looks, and what time it is. It needs nobody else for these, so they work on every device.
import { z } from 'zod'
import { PLACES, type Place } from '../places.ts'
import { DARK, LIGHT } from './computer.ts'
import type { Deed, Said } from './deed.ts'

const GO = '(open|show me|show|go to|take me to|bring me to)'
/** How people call each of them. Only with "my", "the" or "Kakite" in it, or "Open Home" would leave Apple's Home closed. */
const CALLED: Record<Place, string[]> = {
  home: ['(kakites|the|my) home page', 'kakite'],
  'in-person': ['(the|kakites) in person page'],
  meetings: ['(my|the|kakites) meetings [page]'],
  library: ['(my|the|kakites) library'],
  apps: ['my apps', '(my connected|the connected|kakites) apps'],
  you: ['(my|kakites|kakite) settings', 'my account', 'what i see'],
}
const letters = (bigger: boolean): Said => ({
  with: { letters: bigger ? 'bigger' : 'normal' },
  words: bigger
    ? [
        'make (the|my|kakites) (letters|text|font|words) (bigger|larger)',
        '(bigger|larger) (letters|text|font|words)',
        'increase the (text|font|letter) size',
      ]
    : [
        'make (the|my|kakites) (letters|text|font|words) (smaller|normal [again])',
        '(smaller|normal) (letters|text|font|words)',
        'decrease the (text|font|letter) size',
      ],
})
export const KAKITE = {
  go: {
    by: 'kakite',
    says: 'Open {page}',
    tells: 'Open one of Kakite’s own pages for them.',
    takes: z.strictObject({ page: z.enum(PLACES) }),
    said: PLACES.map((page) => ({ with: { page }, words: CALLED[page].map((its) => `${GO} ${its}`) })),
  },
  look: {
    by: 'kakite',
    says: 'Change how Kakite looks',
    tells:
      'How Kakite itself looks. "theme": dark, light, or like their device. "letters": normal or bigger. Only what they asked for.',
    takes: z.strictObject({
      theme: z.enum(['dark', 'light', 'device']).optional(),
      letters: z.enum(['normal', 'bigger']).optional(),
    }),
    said: [
      { with: { theme: 'dark' }, words: ['(make|turn) kakite dark', ...DARK] },
      { with: { theme: 'light' }, words: ['(make|turn) kakite light [again]', ...LIGHT] },
      { with: { theme: 'device' }, words: ['make kakite (follow|like) my (computer|device|mac|phone)'] },
      letters(true),
      letters(false),
    ],
  },
  clock: {
    by: 'kakite',
    says: 'What time it is',
    tells: 'The time and the day it is right now, where they are.',
    takes: z.strictObject({ asks: z.enum(['time', 'day']) }),
    said: [
      { with: { asks: 'time' }, words: ['what time is it [now]', 'what(s| is) the time [now]'] },
      {
        with: { asks: 'day' },
        words: ['what day is it [today]', 'what(s| is) (the|todays) date [today]', 'what(s| is) today'],
      },
    ],
    looks: true,
  },
} as const satisfies Record<string, Deed>
export type OnKakite = keyof typeof KAKITE
