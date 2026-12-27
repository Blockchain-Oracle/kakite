'use client'

import { markFacts } from '@app/core/signing/marks'
import { Marked } from '../signing/sentence'

type MarkedBoxProps = { name: string; value: string; onChange: (value: string) => void; /** It's done, so it stays as it is. */ isLocked?: boolean }

const LONG = 120
/** The same in both layers, or the marks slide away from their words. An iPhone's text box has 3 px of its own on each side. */
const TEXT = '[grid-area:1/1] min-w-0 px-3 py-2 whitespace-pre-wrap [overflow-wrap:anywhere]'

/** Words you can change, with every name, day, number and "not" marked while you do. A text box can't mark a word, so the marks lie under it and wrap just as it does. */
export const MarkedBox = ({ name, value, onChange, isLocked = false }: MarkedBoxProps) => (
  <div className={`marked-box -mx-3 mt-3 grid rounded-card font-medium ${isLocked ? '' : 'hover:bg-blush has-focus:bg-blush'} ${value.length > LONG ? 'text-card' : 'text-title'}`}>
    <div aria-hidden className={`${TEXT} pointer-events-none text-transparent supports-[-webkit-touch-callout:none]:px-[calc(0.75rem+3px)]`}>
      <Marked pieces={markFacts(value)} />
      {/* A line that was only just begun has to have a height. */}
      {'\u200B'}
    </div>
    <textarea lang="en" aria-label={name} value={value} readOnly={isLocked} rows={1} onChange={(event) => onChange(event.target.value)} className={`${TEXT} w-full resize-none overflow-hidden rounded-card bg-transparent outline-offset-0`} />
  </div>
)
