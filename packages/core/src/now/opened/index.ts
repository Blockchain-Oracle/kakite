// What could be offered for a window somebody has just opened, and where in it the line goes that shows what it's about. The rules read it on their own computer, and no AI does.
import type { Piece } from '../../asking/seeing.ts'
import { formIn, isToOffer } from '../../forms/form.ts'
import type { Offered } from '../offered.ts'
import { CALENDARS, type Example } from '../offers.ts'
import { dateIn, type Spot } from './a-date.ts'
import { longTextIn } from './long-text.ts'
import { messagesIn, type Here } from './written.ts'

export type { Spot }
export type Opened = {
  pieces: readonly Piece[]
  title?: string | undefined
  isCut?: boolean | undefined
  /** The one Kakite knows something for. */ app?: Example | undefined
  /** What they call it: the app, or the website. */ name: string
  /** The app's own name for itself. */ id?: string | undefined
}
export type Found = {
  offered: Extract<Offered, { kind: 'date' | 'letter' | 'form' }>
  spots: Spot[]
  /** All of a letter, for when somebody signs it. */ reads?: Spot[]
}

const isACalendar = ({ id, name, title = '' }: Opened) =>
  (id !== undefined && CALENDARS.apps.includes(id)) ||
  CALENDARS.sites.includes(name) ||
  (/^outlook\b/.test(name) && /^calendar\b/i.test(title))

/** The line goes under every box that's empty. */
function formTo(opened: Opened): Found[] {
  const form = formIn(opened)
  if (!form || !isToOffer(form)) return []
  const { name: where, app, title } = opened
  return [
    {
      offered: { kind: 'form', title: form.title ?? title ?? where, where, ...(app && { app }) },
      spots: form.fields.flatMap(({ isEmpty, isTheirs, pieces }) =>
        isEmpty && !isTheirs ? [{ piece: pieces[0]! }] : [],
      ),
    },
  ]
}

/** What they've come to do on that page comes first. Then a long letter, also when there's a day in it: nobody puts a thing in their calendar before they've understood it. */
export function foundIn(opened: Opened, here: Here): Found[] {
  const messages = messagesIn(opened.pieces, here),
    text = longTextIn(messages, opened),
    date = isACalendar(opened) ? undefined : dateIn(messages, here)
  return [
    ...formTo(opened),
    ...(text
      ? [
          {
            offered: {
              kind: 'letter' as const,
              title: text.title,
              words: text.words,
              where: opened.name,
              ...(opened.app && { app: opened.app }),
            },
            spots: text.spots,
            reads: text.reads,
          },
        ]
      : []),
    ...(date ? [{ offered: dated(date), spots: date.spots }] : []),
  ]
}
const dated = ({ said, isQuote, title, start, end }: NonNullable<ReturnType<typeof dateIn>>) => ({
  kind: 'date' as const,
  said,
  isQuote,
  title,
  start,
  end,
})
/** The same one, opened again. */
export const sameAs = ({ offered }: Found) =>
  offered.kind === 'date'
    ? `${offered.title} ${offered.start}`
    : `${offered.title} ${offered.kind === 'form' ? offered.where : offered.words.length}`
