// What's on a day, as a list: the hour on the left, and what it is on the right.
import { Fragment } from 'react'

type Row = { at: string; what: string }
const ROW = /^(\d{1,2}[:.]\d{2}(?:\s?[ap]m)?|\d{1,2}\s?[ap]m)[\s,:–-]+(.+)$/i

/** The rows, when every line begins with an hour. Otherwise nothing: then it's a sentence, and reads as one. */
export function dayIn(words: string): Row[] {
  const lines = words.split('\n').filter((line) => line.trim()),
    rows = lines.flatMap((line) => {
      const [, at, what] = ROW.exec(line.trim()) ?? []
      return at && what ? [{ at, what }] : []
    })
  return rows.length === lines.length ? rows : []
}

export const Day = ({ of }: { of: readonly Row[] }) => (
  <dl className="day">
    {of.map(({ at, what }) => (
      <Fragment key={`${at} ${what}`}>
        <dt>{at}</dt>
        <dd>{what}</dd>
      </Fragment>
    ))}
  </dl>
)
