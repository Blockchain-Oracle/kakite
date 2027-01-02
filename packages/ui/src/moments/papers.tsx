// “What did Tola attach?”: the first page, who it’s from and what it says in a sentence. Somebody signs it to them, it opens, or they keep it. Several lie beside each other to pick from.
import {
  saysNoPaper,
  saysPaper,
  saysPapers,
  paperCalled,
  tellsPapers,
  type Paper,
  type Papers,
} from '@kakite/core/inbox/papers'
import { leavesLetter } from '@kakite/core/inbox/which-letter'
import { fileNameOf, isAnyPicture, MOST_FILE_BYTES, PLACES } from '@kakite/core/kept/file'
import { calledInside } from '@kakite/core/memory/who'
import { use, useEffect, useEffectEvent, useState, type CSSProperties } from 'react'
import { openFile, opensHere, showFile } from '../engine/files.ts'
import { begin } from '../engine/jobs.ts'
import type { Brought, PapersLooks } from '../engine/papers.ts'
import { useHint, useInFront, type InFront } from '../frame/shape-context.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Look } from '../parts/made.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useActs } from '../use/acts.ts'
import { useToFiles } from '../use/files.ts'
import { usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { SignsContext, WHAT_IT_SAYS } from '../use/signer.ts'
import { useStore } from '../use/store.ts'
import { useThings } from '../use/things.ts'
import { Wrong } from './inbox-wrong.tsx'
import { Line } from './line.tsx'
import { Looking } from './looking.tsx'
import { useAsks } from './signed-answers.ts'

const A_LOOK_MS = 30_000,
  NOTHING_MS = 6_000,
  /** More than these stay where they are, and it says how many. */ MOST_SHOWN = 6
const SAYS = {
  sign: 'Sign it to me',
  open: 'Open',
  keep: 'Keep it',
  kept: 'In Library',
  others: 'The others',
  letter: 'The letter',
}

type Its = {
  its: PapersLooks
  /** How they asked for it. */ words: string
  /** Somebody reads it to them. If they put this aside, it comes back by itself. */ begun?:
    | ((job: string) => void)
    | undefined
  look: (job: string) => void
  /** It was opened from a letter, and that's where it goes back to. */ isInLetter?: boolean
  done: () => void
}
export function Attached({ its, words, begun, look, isInLetter = false, done }: Its) {
  const { places, found } = useStore(its.now),
    [newest] = found
  if (places.some(({ is }) => is === 'looks')) return <Looking words={words} places={places} done={done} />
  if (!newest) return <Nothing its={its} done={done} />
  return (
    <These
      papers={newest}
      by={its.by ?? newest.by.name}
      app={places.find(({ at }) => at === newest.at)}
      words={words}
      begun={begun}
      look={look}
      isInLetter={isInLetter}
      done={done}
    />
  )
}

/** Nobody attached anything, or one of the places to look in says nothing. */
function Nothing({ its: { now, kind, by, said, again }, done }: Pick<Its, 'its' | 'done'>) {
  const { places } = useStore(now),
    wrong = places.filter(({ is }) => is === 'silent' || is === 'out'),
    fine = places.filter((one) => !wrong.includes(one)),
    [first] = fine,
    none =
      first &&
      saysNoPaper(
        kind,
        by ?? said,
        fine.map(({ label }) => label),
      )
  return (
    <div className="inbox-nothing">
      {none && (
        <Line
          says={none.says}
          small={none.small}
          logo={<AppMark small app={first.app} name={first.name} />}
          lasts={NOTHING_MS}
          gone={done}
        />
      )}
      {wrong.map((place, i) => (
        <Wrong
          key={place.at}
          place={place}
          again={again}
          isBeside={Boolean(none) || i > 0}
          gone={none ? undefined : done}
        />
      ))}
    </div>
  )
}

const isTooBig = ({ size }: Paper) => size > MOST_FILE_BYTES

type Theirs = {
  papers: Papers
  by: string
  app: { app: string; name: string } | undefined
} & Omit<Its, 'its'>
function These({ papers, by, app, words, begun, look, isInLetter, done }: Theirs) {
  const engine = useEngine(),
    { at, all, link } = papers,
    shown = all.slice(0, MOST_SHOWN),
    [brought] = useState(() =>
      shown.map((paper) => (isTooBig(paper) ? undefined : engine.papers.bring(at, paper, words))),
    ),
    [open, setOpen] = useState(shown.length === 1 ? 0 : undefined),
    letter = isInLetter ? { says: SAYS.letter, does: done } : undefined,
    back = shown.length > 1 ? { says: SAYS.others, does: () => setOpen(undefined) } : letter,
    there = link
      ? { says: `Open ${app?.name ?? 'it there'}`, does: () => void window.open(link, '_blank', 'noopener') }
      : undefined,
    which = open === undefined ? undefined : shown[open],
    its = open === undefined ? undefined : brought[open]
  if (which && !its)
    return (
      <Line
        says={`${fileNameOf(which)} is too big to bring here.`}
        stays="waits"
        acts={[there, back].filter((one) => one !== undefined)}
        gone={back?.does ?? done}
      />
    )
  if (which && its)
    return <OnePaper key={open} its={its} paper={which} {...{ by, words, back, begun, look, done, there }} />
  return (
    <Several
      papers={papers}
      shown={shown}
      brought={brought}
      more={all.length - shown.length}
      title={saysPapers(by, all)}
      {...{ words, there, letter, done }}
      pick={setOpen}
    />
  )
}

type There = { says: string; does: () => void; isMain?: boolean } | undefined
type Alone = {
  its: Brought
  paper: Paper
  by: string
  /** To the others, or to the letter it came with. */ back: There
  there: There
} & Omit<Its, 'its' | 'isInLetter'>
function OnePaper({ its, paper, by, words: asked, back, begun, look, done, there }: Alone) {
  const engine = useEngine(),
    { file: came, looks, pages, words, says, why, isRead } = useStore(its.now),
    shown = useStore(engine.signer.shown),
    { files } = useThings(),
    { act, busy, tell } = useActs(),
    { signTo, means, wants } = use(SignsContext),
    toFiles = useToFiles(),
    { go } = useWhere(),
    // It may be kept by now, or thrown away on another device.
    file = files.find(({ id }) => id === came?.id) ?? came,
    { name, kind } = paper,
    isPicture = isAnyPicture(kind),
    isSigned = Boolean(words) && shown?.of === words
  useEffect(() => its.reads(), [its])
  usePasses(isSigned || busy || (!file && !why) ? undefined : A_LOOK_MS, done)

  const id = file?.id,
    /** A page somebody photographed has no words, and a letter from Word doesn't tell them here. So it's read, and then it's signed. */
    reads = () =>
      void act(SAYS.sign, async () => {
        wants()
        const job = await begin(engine, WHAT_IT_SAYS, { file: id })
        begun?.(job)
        look(job)
      }),
    sign = () => (words ? void signTo(words, { isPressed: true }) : reads()),
    open = () =>
      void act(SAYS.open, async () => {
        if (!file) return
        if (!opensHere()) return void ((await showFile(file)) || go(`/library/${file.id}`))
        if ((await openFile(file)) === 'shown')
          tell({
            words: 'This kind does something by itself when it’s opened. So here’s where it lies, and you open it.',
          })
      }),
    keep = () => void act(SAYS.keep, () => toFiles({ do: 'keep', id: file!.id })),
    canSign = Boolean(file && isRead) && !isPicture,
    acts: NonNullable<There>[] = [
      ...(canSign ? [{ says: SAYS.sign, does: sign, isMain: true }] : []),
      ...(file ? [{ says: SAYS.open, does: open, isMain: isPicture }] : []),
      ...(file
        ? [file.until ? { says: SAYS.keep, does: keep } : { says: SAYS.kept, does: () => go(`/library/${file.id}`) }]
        : []),
      ...(back ? [back] : []),
    ],
    asks = useAsks(acts, false)
  const readsIt = canSign && !words,
    isMeant = useEffectEvent(reads)
  useEffect(
    () => (words ? means({ words }) : readsIt ? means({ words: '', reads: () => isMeant() }) : undefined),
    [means, words, readsIt],
  )
  useInFront({
    said: () => undefined,
    asks,
    heard: (said) => {
      const leaves = leavesLetter(said)
      if (!leaves) return undefined
      if (leaves === 'back' && back) back.does()
      else done()
      return ''
    },
    ...(file
      ? { file: { id: file.id, asked, name, outOf: file.outOf } }
      : { lies: { asked, said: tellsPapers(fileNameOf(paper), [paper]) } }),
  })
  useHint(file && !why ? 'Ask me about this' : undefined)
  if (why)
    return (
      <Line
        says={why}
        stays="waits"
        again={its.again}
        acts={[there, back].filter((one) => one !== undefined)}
        gone={back?.does ?? done}
      />
    )
  return (
    <section
      className="paper-one"
      data-pic={isPicture ? '' : undefined}
      data-runs={isRead ? undefined : ''}
      role="status"
      aria-busy={!isRead}
    >
      <span className="paper-look">
        <Look file={file ?? paper} at={looks} />
      </span>
      <div>
        <h2 dir="auto">{name}</h2>
        <p>
          {saysPaper(calledInside(by), { kind, pages: file?.pages ?? pages })} {says && <span dir="auto">{says}</span>}
        </p>
        <div className="paper-acts">
          {acts.map(({ says: on, does, isMain }) => (
            <Button key={on} look={isMain ? 'main' : 'plain'} busy={busy === on} onClick={does}>
              {on}
            </Button>
          ))}
        </div>
      </div>
    </section>
  )
}

function Several({
  papers: { all },
  shown,
  brought,
  more,
  title,
  words,
  there,
  letter,
  pick,
  done,
}: {
  papers: Papers
  shown: readonly Paper[]
  brought: readonly (Brought | undefined)[]
  more: number
  title: string
  words: string
  there: There
  letter: There
  pick: (at: number) => void
  done: () => void
}) {
  const names = shown.map((paper) => paper.name),
    heard: InFront['heard'] = (said) => {
      const at = paperCalled(said, names)
      if (at !== undefined) pick(at)
      else if (leavesLetter(said) === 'close' || (letter && leavesLetter(said))) done()
      else return undefined
      return ''
    },
    acts = [more > 0 ? there : undefined, letter].filter((one) => one !== undefined),
    asks = useAsks(acts, false)
  useHint('Say which one')
  usePasses(A_LOOK_MS, done)
  useInFront({
    said: () => undefined,
    asks,
    heard,
    which: shown.map((paper, i) => (isAnyPicture(paper.kind) ? `The ${PLACES[i]} one` : paper.name)),
    lies: { asked: words, said: tellsPapers(title, all) },
  })
  return (
    <section className="papers" role="status">
      <h2 dir="auto">{title}</h2>
      <ol className="made-pick">
        {shown.map((paper, i) => (
          <li key={paper.part} style={{ '--i': i } as CSSProperties}>
            <button type="button" aria-label={fileNameOf(paper)} onClick={() => pick(i)}>
              {brought[i] ? <ItsLook its={brought[i]} paper={paper} /> : <Plain paper={paper} />}
              {isAnyPicture(paper.kind) ? <b>{i + 1}</b> : <small dir="auto">{paper.name}</small>}
            </button>
          </li>
        ))}
      </ol>
      {(more > 0 || letter) && (
        <div className="paper-acts">
          {more > 0 && <p>{more} more in that email.</p>}
          {acts.map(({ says, does }) => (
            <Button key={says} look="plain" onClick={does}>
              {says}
            </Button>
          ))}
        </div>
      )}
    </section>
  )
}
function ItsLook({ its, paper }: { its: Brought; paper: Paper }) {
  const { file, looks } = useStore(its.now)
  return (
    <span className="made-look">
      <Look file={file ?? paper} at={looks} />
    </span>
  )
}
const Plain = ({ paper }: { paper: Paper }) => (
  <span className="made-look">
    <Look file={paper} />
  </span>
)
