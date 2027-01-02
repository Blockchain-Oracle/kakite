// How something Kakite made looks: big on its page, small in a list, and in a row where there are several.
import { addressOf, BY_THEM, choicesOf, whatIs, type MadeFile } from '@kakite/core/kept/file'
import type { Job } from '@kakite/core/kept/job'
import { FileText } from 'lucide-react'
import { Go } from './which-window.tsx'
import { timeOf } from '@kakite/core/when'

/** Its first page. A kind that has none is a plain sheet with its letters on it. */
export function Look({
  file: { id, kind, picture },
  at = picture && addressOf(id, 'picture'),
  says = '',
}: {
  file: Pick<MadeFile, 'id' | 'kind' | 'picture'>
  /** Where its picture is, when it was drawn on this very page. */ at?: string | undefined
  /** For somebody who can't see it. Empty where its name stands beside it. */ says?: string
}) {
  if (!at)
    return (
      <span className="sheet" role={says ? 'img' : undefined} aria-label={says || undefined}>
        <FileText size={26} aria-hidden />
        <b>{kind.toUpperCase()}</b>
      </span>
    )
  return (
    <img
      className="look"
      src={at}
      alt={says}
      width={picture?.wide}
      height={picture?.high}
      decoding="async"
      loading="lazy"
      draggable={false}
    />
  )
}

/** Where it comes from. What was attached somewhere wasn't made here. */
export const fromWhere = ({ kind, outOf, step }: Pick<MadeFile, 'kind' | 'outOf' | 'step'>) =>
  `${whatIs(kind)}, ${step === BY_THEM ? 'changed by you' : outOf ? `from ${outOf}` : 'made by Kakite'}`
export const madeLine = (file: MadeFile, all: MadeFile[]) => {
  const { length } = choicesOf(file, all)
  return length > 1 && !file.picked ? `${length} to pick from` : fromWhere(file)
}

export const MadeLine = ({ file, all, end }: { file: MadeFile; all: MadeFile[]; end?: React.ReactNode }) => (
  <Go className="item" to={['library', file.id]}>
    <span className="mark thumb">
      <Look file={file} />
    </span>
    <span>
      <b>
        <bdi>{file.name}</bdi>
      </b>
      <small>{madeLine(file, all)}</small>
    </span>
    {end ?? <time dateTime={file.madeAt}>{timeOf(file.madeAt)}</time>}
  </Go>
)

/** What's there of what a job made. What they threw away or took back isn't. */
export const madeIn = ({ steps }: Pick<Job, 'steps'>, all: MadeFile[]) => {
  const ids = new Set(steps.flatMap(({ files = [], stands }) => (stands === 'done' ? files : [])))
  return all
    .filter(({ id }) => ids.has(id))
    .toSorted((a, b) => (a.number ?? 0) - (b.number ?? 0) || a.id.localeCompare(b.id))
}

const IN_A_ROW = 4
/** A few of them, small, in the black shape. */
export function Thumbs({ files }: { files: MadeFile[] }) {
  const more = files.length - IN_A_ROW
  return (
    <div className="thumbs">
      {files.slice(0, IN_A_ROW).map((file) => (
        <Go key={file.id} to={['library', file.id]} aria-label={file.number ? `Number ${file.number}` : file.name}>
          <Look file={file} />
        </Go>
      ))}
      {more > 0 && <b>+{more}</b>}
    </div>
  )
}
