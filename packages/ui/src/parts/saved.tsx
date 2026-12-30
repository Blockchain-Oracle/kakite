import { isOver } from '@kakite/core/cards'
import { becameOf, didOf, newestOf, type Job } from '@kakite/core/jobs'
import { shownOf, whatIs } from '@kakite/core/files'
import type { ReactNode } from 'react'
import type { useShared } from '../data/links.ts'
import { isDraft } from '../data/making.ts'
import { savedAction } from '../data/result.ts'
import { isKind, type MyCard, type useThings } from '../data/things.ts'
import { isSend, titleOf } from '../frame/card.tsx'
import { goesOnLater } from '../frame/job.tsx'
import { SharedLine } from '../places/shared.tsx'
import { MadeLine } from './made.tsx'
import { CardLine, JobLine, TalkLine, ThingLine } from './thing.tsx'

export const kinds = ['Letters and messages', 'Signed links', 'Talks and calls', 'Things I made', 'Things I did', 'Notes', 'Answers'] as const
type Entry = {
  id: string
  at: string
  kind: typeof kinds[number]
  recent: boolean
  later?: boolean
  message?: MyCard
  inProgress?: boolean
  line: () => ReactNode
  search: () => { people: string[]; words: (string | undefined)[] }
}
export type Records = { data: ReturnType<typeof useThings>; links: ReturnType<typeof useShared> }

const namesOf = (names: (string | undefined)[]) => names.filter((name): name is string => Boolean(name?.trim()))
function conversation(job: Job) {
  const turns = [job, ...(job.talked ?? [])]
  const rows = turns.flatMap(turn => turn.rows ?? [])
  return {
    people: namesOf(rows.map(row => row.who)),
    words: [
      ...turns.flatMap(turn => [turn.asked, turn.says, ...(turn.looked ?? []).flatMap(item => [item.app, item.account])]),
      ...rows.flatMap(row => [row.what, row.app, row.when]),
      ...didOf(job).flatMap(step => [step.says, step.app, step.account]),
    ],
  }
}

// A file or receipt can stand alone only when it covers the entire request.
// Retain conversation history, additional answers, problems and Undo targets.
function represented(job: Job, files: Set<string>, sent: Map<string, string | undefined>) {
  if (job.stands !== 'done' || job.talked?.length || job.since || job.next?.length || job.rows?.length || job.links?.length || job.looked?.length) return false
  if (job.part || job.needs || job.wants || job.question || job.isUnchecked || job.opensFrom) return false
  const steps = newestOf(job)
  if (job.says && job.says !== becameOf(job) && !(steps.length === 1 && steps[0]?.says === job.says)) return false
  return steps.length > 0 && steps.every(step =>
    step.stands === 'done' && !step.canUndo && !step.warns && !step.looks &&
    (step.card ? sent.get(step.card) === job.id : step.files?.length && step.files.every(id => files.has(id))))
}

// Home uses just the first few recent entries. Only Library indexes full
// transcripts, and only visible rows need React elements.
export function savedEntries({ data: { things, files, jobs, cards }, links }: Records) {
  const entries: Entry[] = []
  for (const thing of things.filter(isKind('note'))) entries.push({
    id: thing.id, recent: !isDraft(thing), at: thing.madeAt, kind: thing.body.to === undefined ? 'Notes' : 'Letters and messages',
    search: () => ({ words: [thing.words], people: namesOf([thing.body.to]) }),
    line: () => <ThingLine thing={thing} />,
  })
  for (const thing of things.filter(isKind('talk'))) entries.push({
    id: thing.id, recent: true, at: thing.madeAt, kind: 'Talks and calls',
    search: () => ({
      people: namesOf(thing.body.people.map(one => one.name)),
      words: [thing.words, thing.body.app, thing.body.agreed?.short, ...thing.body.lines.flatMap(one => [one.words, one.english, one.theirs])],
    }),
    line: () => <TalkLine thing={thing} />,
  })
  const receipts = cards.filter(isOver)
  for (const card of receipts) entries.push({
    id: card.id, recent: true, message: card.correspondence ? card : undefined, at: card.stoodAt, kind: isSend(card) ? 'Letters and messages' : 'Things I did',
    search: () => ({ people: namesOf(card.to.map(reader => reader.name)), words: [card.words, titleOf(card), card.about, card.app, card.account, ...card.to.map(reader => reader.address)] }),
    line: () => <CardLine card={card} in="library" />,
  })
  const shown = shownOf(files)
  for (const file of shown) entries.push({
    id: file.id, recent: true, at: file.madeAt, kind: 'Things I made',
    search: () => ({ people: [], words: [file.name, file.asked, whatIs(file.kind), 'Kakite'] }),
    line: () => <MadeLine file={file} all={files} />,
  })
  const visible = new Set(shown.map(file => file.id))
  const sent = new Map(receipts.filter(card => card.stands === 'sent').map(card => [card.id, card.group]))
  for (const job of jobs) {
    if (represented(job, visible, sent)) continue
    const later = goesOnLater(job)
    entries.push({
      id: job.id, later, inProgress: job.stands === 'going', recent: job.stands === 'done', at: later && job.wakesAt ? job.wakesAt : job.stoodAt,
      kind: savedAction(job) ? 'Things I did' : 'Answers',
      search: () => conversation(job),
      line: () => <JobLine job={job} in="library" />,
    })
  }
  for (const link of links) entries.push({
    id: link.id, recent: true, at: link.madeAt, kind: 'Signed links',
    search: () => ({ people: [], words: [link.words, 'Signed link'] }),
    line: () => <SharedLine shared={link} />,
  })
  return entries.toSorted((a, b) => b.at.localeCompare(a.at))
}
