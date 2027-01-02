// "Fill this in for me." Kakite puts what it knows into the form in front of them, and what only they know gets a ring. By rules alone (`forms/`): no AI ever sees what somebody saved.
import { z } from 'zod'
import type { Deed, Said } from './deed.ts'

const THE_FORM = '(the|this|that|my) [whole] form',
  BOXES = '(the|these|those|all the) [empty] (boxes|fields|blanks)',
  IT = '(this|that|it|everything|all of it|all of this)',
  MINE = '[(all|all of)] my (details|data|info|information|particulars|name and address)'
/** What the button on an offer says for them. */
export const FILL_IT_IN = 'Fill this in for me.'

export const FILL_IN = {
  fill_in: {
    by: 'computer',
    byRule: true,
    says: 'Fill in the form',
    tells: 'Put what’s known about them into the form in front of them.',
    takes: z.strictObject({}),
    said: [
      {
        words: [
          `(fill|fill in|fill out|complete) ${THE_FORM} [(in|out)]`,
          `fill ${IT} (in|out)`,
          `fill (in|out) (${IT.slice(1, -1)}|what you know|what you can)`,
          `fill (in|out) ${BOXES}`,
          `fill ${BOXES} [(in|out)]`,
          `(fill in|enter|put in|type in) ${MINE} [(here|there)]`,
          `put ${MINE} (in|in here|in there|in the form|into the form)`,
        ],
      },
    ] satisfies Said[],
  },
} as const satisfies Record<string, Deed>
