// A numbered row in a current answer can be chosen. An older exchange
// keeps the same evidence but must never send a choice to a newer question.
import type { MadeFile } from '@kakite/core/kept/file'
import { originOf, type Choice, type Exchange, type Job, type Looked } from '@kakite/core/kept/job'
import { ExternalLink } from 'lucide-react'
import { Fragment } from 'react'
import { Go } from './which-window.tsx'
import { AppMark, PersonMark } from './app-mark.tsx'
import { Look } from './made.tsx'

function Contents({
  row,
  sources,
  number,
  file,
}: {
  row: Choice
  sources: Looked[] | undefined
  number: number
  file?: MadeFile | undefined
}) {
  const { who, what, when, site } = row
  const source = originOf(row, sources)
  const { app, logo, account } = source ?? {}
  const under = [who, app, account, when, site].filter((one) => one !== undefined)
  const mark = file ? (
    <span className="mark thumb">
      <Look file={file} />
    </span>
  ) : who ? (
    <PersonMark name={who} logo={logo} />
  ) : app ? (
    <AppMark app={logo} name={app} />
  ) : (
    <span className="mark">{number}</span>
  )
  return (
    <>
      {mark}
      <span>
        <b dir="auto">{what}</b>
        {under.length > 0 && (
          <small>
            {under.map((one, k) => (
              <Fragment key={k}>
                {k > 0 && ', '}
                <bdi>{one}</bdi>
              </Fragment>
            ))}
          </small>
        )}
      </span>
    </>
  )
}

export function EarlierRows({ exchange }: { exchange: Exchange }) {
  if (!exchange.rows?.length) return null
  return (
    <ol className="rows earlier">
      {exchange.rows.map((row, i) => (
        <li key={i}>
          <Contents row={row} sources={exchange.looked} number={i + 1} />
        </li>
      ))}
    </ol>
  )
}

export function Rows({
  job: { rows = [], others, looked },
  files,
  busy,
  say,
}: {
  job: Job
  files: MadeFile[]
  busy: boolean
  /** Pressing one is the same as signing it. */ say: (words: string) => void
}) {
  if (!rows.length) return null
  return (
    <ol className="rows">
      {rows.map((row, i) => {
        const { what, link } = row
        const file = files.find((one) => one.id === row.file)
        const its = <Contents row={row} sources={looked} number={i + 1} file={file} />
        return (
          <li key={`${i} ${what}`}>
            {file ? (
              <Go to={['library', file.id]}>{its}</Go>
            ) : (
              <button type="button" disabled={busy} onClick={() => say(`Number ${i + 1}`)}>
                {its}
              </button>
            )}
            {link && !file && (
              <a href={link} target="_blank" rel="noreferrer" aria-label={`Open “${what}”`}>
                <ExternalLink size={18} aria-hidden />
              </a>
            )}
          </li>
        )
      })}
      {others && (
        <li className="before">
          <button type="button" disabled={busy} onClick={() => say(`Show me the other ${others}`)}>
            And {others} more
          </button>
        </li>
      )}
    </ol>
  )
}
