// A few things under an answer, to pick from: who still waits, what was attached, when they're free. "The second one" is about these.
import type { MadeFile } from '@kakite/core/files'
import type { Job } from '@kakite/core/jobs'
import { ExternalLink } from 'lucide-react'
import { Fragment } from 'react'
import { Go } from '../frame/where.tsx'
import { AppMark } from './app-mark.tsx'
import { Face } from './face.tsx'
import { Look } from './made.tsx'

export function Rows({ job: { rows = [], others }, files, busy, say }: { job: Job; files: MadeFile[]; busy: boolean; /** Pressing one is the same as signing it. */ say: (words: string) => void }) {
  if (!rows.length) return null
  return (
    <ol className="rows">
      {rows.map(({ what, who, when, app, logo, link, site, file: id }, i) => {
        const file = files.find((one) => one.id === id), under = [who, app, when, site].filter((one) => one !== undefined)
        const mark = file ? <span className="mark thumb"><Look file={file} /></span> : who ? <Face name={who} /> : app ? <AppMark app={logo} name={app} /> : <span className="mark">{i + 1}</span>
        const its = <>{mark}<span><b dir="auto">{what}</b>{under.length > 0 && <small>{under.map((one, k) => <Fragment key={one}>{k > 0 && ', '}<bdi>{one}</bdi></Fragment>)}</small>}</span></>
        return (
          <li key={`${i} ${what}`}>
            {file ? <Go to={['library', file.id]}>{its}</Go> : <button type="button" disabled={busy} onClick={() => say(`Number ${i + 1}`)}>{its}</button>}
            {link && !file && <a href={link} target="_blank" rel="noreferrer" aria-label={`Open “${what}”`}><ExternalLink size={18} aria-hidden /></a>}
          </li>
        )
      })}
      {others && <li className="before"><button type="button" disabled={busy} onClick={() => say(`Show me the other ${others}`)}>And {others} more</button></li>}
    </ol>
  )
}
