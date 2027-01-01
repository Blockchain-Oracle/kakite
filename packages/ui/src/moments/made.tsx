// Something Kakite made, right where you asked for it: three to pick from, one to look at and change, or one that still misses something.
import { PLACES, saidWhich, type MadeFile } from '@kakite/core/kept/file'
import { isOpen, type Job } from '@kakite/core/kept/job'
import { asksFor, changeLike, fillsIn, likeThat, saysMissing, type MadeNow } from '@kakite/core/kept/made'
import { Trash2, Undo2 } from 'lucide-react'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { useInFront } from '../frame/shape-context.ts'
import { Button } from '../parts/button.tsx'
import { Look } from '../parts/made.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'
import { useActs } from '../use/acts.ts'
import { useToFiles } from '../use/files.ts'
import { reduced } from '../use/reduced.ts'
import { Line, undoes } from './line.tsx'
import { useAsks } from './signed-answers.ts'
import type { Does } from './use-job.ts'

const SAYS = { bin: 'Throw it away', undo: 'Undo', open: 'Open' }

export function Made({
  job,
  now: { is, of },
  does,
  begins,
  binned,
}: {
  job: Job
  now: MadeNow
  does: Does
  /** What they typed for it goes on as an order of its own. */ begins: (words: string, file: string) => Promise<void>
  binned: (file: MadeFile) => void
}) {
  const [file] = of
  if (is === 'pick') return <PickOne of={of} />
  return is === 'missing' ? (
    <Missing key={file!.id} job={job} file={file!} begins={begins} binned={binned} />
  ) : (
    <There key={file!.id} job={job} file={file!} does={does} binned={binned} />
  )
}

/* ---------- three to pick from ---------- */

/** So long the one they picked stands there, and the others go. */
const GOES_MS = 420
function PickOne({ of }: { of: MadeFile[] }) {
  const toFiles = useToFiles(),
    { act, busy } = useActs(),
    [won, setWon] = useState<string>(),
    [{ id, asked, name }] = of as [MadeFile]
  const pick = (one: MadeFile) =>
    act('pick', async () => {
      setWon(one.id)
      try {
        await Promise.all([
          toFiles({ do: 'pick', id: one.id }),
          new Promise((is) => setTimeout(is, reduced() ? 0 : GOES_MS)),
        ])
      } catch (error) {
        setWon(undefined)
        throw error
      }
    })
  useInFront({
    file: { id, asked, name },
    said: () => undefined,
    which: of.map((_, i) => `The ${PLACES[i]} one`),
    heard(words) {
      const at = saidWhich(words, of.length),
        one = at && of[at - 1]
      if (!one) return undefined
      void pick(one)
      return ''
    },
  })
  return (
    <ol className="made-pick" aria-label={`${name}: pick one`} aria-busy={Boolean(busy)}>
      {of.map((one, i) => (
        <li key={one.id} style={{ '--i': i } as CSSProperties} data-is={won && (won === one.id ? 'won' : 'goes')}>
          <button type="button" aria-label={`Number ${i + 1}`} disabled={Boolean(busy)} onClick={() => void pick(one)}>
            <span className="made-look">
              <Look file={one} />
            </span>
            <b>{i + 1}</b>
          </button>
        </li>
      ))}
    </ol>
  )
}

/* ---------- one of them ---------- */

/** Its picture, and everything about it beside that. */
function One({
  file,
  title,
  small,
  like,
  corner,
  runs,
  children,
}: {
  file: MadeFile
  title: string
  small?: string | undefined
  /** In their own words: what they said, or could say. */ like?: string | undefined
  corner?: ReactNode
  /** It's being changed right now. */ runs?: boolean
  children?: ReactNode
}) {
  return (
    <section className="made-one" data-runs={runs ? '' : undefined} aria-busy={runs}>
      <span className="made-look">
        <Look file={file} says={file.name} />
      </span>
      <div className="made-side">
        <header>
          <div>
            <h2 dir="auto">{title}</h2>
            {(small || like) && (
              <p>
                {small} {like && <q dir="auto">{like}</q>}
              </p>
            )}
          </div>
          {corner}
        </header>
        {children}
      </div>
    </section>
  )
}
const Bin = ({ busy, drop }: { busy: boolean; drop: () => void }) => (
  <Button look="round" aria-label={SAYS.bin} title={SAYS.bin} disabled={busy} onClick={drop}>
    <Trash2 size={21} aria-hidden />
  </Button>
)
/** It lies in the bin with everything that belongs to it, and the way back stands there for a moment. */
function useDrop(file: MadeFile, binned: (file: MadeFile) => void) {
  const toFiles = useToFiles(),
    { act, busy } = useActs()
  return {
    busy: Boolean(busy),
    drop: () =>
      void act('drop', async () => {
        await toFiles({ do: 'drop', id: file.id })
        binned(file)
      }),
  }
}

function There({
  job,
  file,
  does,
  binned,
}: {
  job: Job
  file: MadeFile
  does: Does
  binned: (file: MadeFile) => void
}) {
  const { id, asked, name, before } = file,
    { drop, busy } = useDrop(file, binned),
    { go } = useWhere(),
    // Without one it was taken back already, and this is the one from before.
    step = job.steps.find((one) => one.stands === 'done' && one.canUndo && one.files?.includes(id))?.id,
    canUndo = Boolean(before && step),
    undo = () => void does.undo(step),
    asks = useAsks(
      [
        { says: SAYS.open, does: () => go(`/library/${id}`) },
        canUndo ? { says: SAYS.undo, does: undo } : { says: SAYS.bin, does: drop },
      ],
      false,
    )
  useInFront({ file: { id, asked, name }, said: () => undefined, asks })
  return (
    <One
      file={file}
      title={name}
      small="Sign what to change, like"
      like={changeLike(file)}
      corner={
        canUndo ? (
          <Button
            look="round"
            aria-label={SAYS.undo}
            title={SAYS.undo}
            disabled={does.busy || isOpen(job)}
            onClick={undo}
          >
            <Undo2 size={21} aria-hidden />
          </Button>
        ) : (
          <Bin busy={busy} drop={drop} />
        )
      }
    >
      <div className="made-acts">
        <Go className="btn" to={['library', id]}>
          {SAYS.open}
        </Go>
      </div>
    </One>
  )
}

/** They said what should be different, and until that's there the old one stands there with the line running over it. */
export function Changing({ file, asked, does }: { file: MadeFile; asked: string; does: Does }) {
  return (
    <One file={file} title={file.name} like={asked} runs>
      <div className="made-acts">
        <Button look="plain" disabled={does.busy} onClick={() => void does.stop()}>
          Stop
        </Button>
      </div>
    </One>
  )
}

/* ---------- something is missing in it ---------- */

/** So many at once. More than that is said, and not filled in one by one. */
const MOST_FIELDS = 3
function Missing({
  job,
  file,
  begins,
  binned,
}: {
  job: Job
  file: MadeFile
  begins: (words: string, file: string) => Promise<void>
  binned: (file: MadeFile) => void
}) {
  const { id, asked, name, open } = file,
    { drop, busy } = useDrop(file, binned),
    { act, busy: isSending } = useActs(),
    [typed, setTyped] = useState<string[]>([]),
    fields = open.slice(0, MOST_FIELDS),
    words = fillsIn(open, typed),
    asks = useAsks([{ says: SAYS.bin, does: drop }], false)
  useInFront({ file: { id, asked, name }, said: () => undefined, asks })
  return (
    <One
      file={file}
      title={saysMissing(open, job.says)}
      small={`Sign it, or type it here.${likeThat(open[0]!) ? ' Like' : ''}`}
      like={likeThat(open[0]!)}
      corner={<Bin busy={busy} drop={drop} />}
    >
      <form
        className="made-gaps"
        onSubmit={(sent) => {
          sent.preventDefault()
          if (words) void act('fill', () => begins(words, id))
        }}
      >
        {fields.map((called, i) => (
          <input
            key={called}
            aria-label={called}
            placeholder={asksFor(called)}
            autoComplete="off"
            value={typed[i] ?? ''}
            onChange={({ target }) => setTyped(fields.map((_, at) => (at === i ? target.value : (typed[at] ?? ''))))}
          />
        ))}
        {words && (
          <Button type="submit" busy={Boolean(isSending)}>
            Put it in
          </Button>
        )}
      </form>
    </One>
  )
}

/* ---------- thrown away ---------- */

const BIN_MS = 6_000
export function InTheBin({ file, back, over }: { file: MadeFile; back: () => void; over: () => void }) {
  const toFiles = useToFiles(),
    { act } = useActs()
  return (
    <Line
      says="In the bin."
      done
      gone={over}
      lasts={BIN_MS}
      acts={[
        undoes(
          () =>
            void act('back', async () => {
              await toFiles({ do: 'bring back', id: file.id })
              back()
            }),
        ),
      ]}
    />
  )
}
