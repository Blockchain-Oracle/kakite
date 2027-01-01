import { isOver } from '@kakite/core/cards/card'
import { didOf, represented, type Job } from '@kakite/core/kept/job'
import { shownOf, whatIs, wholeOf } from '@kakite/core/kept/file'
import type { ReactNode } from 'react'
import type { useShared } from '../../use/links.ts'
import { isDraft } from '../../data/making.ts'
import { savedAction } from '@kakite/core/kept/outcome'
import { isKind, type MyCard } from '@kakite/core/kept/kept'
import type { useThings } from '../../use/things.ts'
import { CardMark } from '../../moments/card-head.tsx'
import { isSend, titleOf } from '@kakite/core/cards/says'
import { goesOnLater } from '@kakite/core/kept/job-line'
import { madeNow } from '@kakite/core/kept/made'
import { saysMore } from '@kakite/core/kept/parts'
import { SharedLine } from '../shared.tsx'
import { Look, MadeLine } from '../../parts/made.tsx'
import { JobMark, NoteMark, TalkMark } from '../../parts/saved-mark.tsx'
import { Link2 } from 'lucide-react'
import { CardLine, JobLine, TalkLine, ThingLine } from './line.tsx'

export const kinds = [
  'Letters and messages',
  'Signed links',
  'Talks and calls',
  'Things I made',
  'Things I did',
  'Notes',
  'Answers',
] as const
type Entry = {
  id: string
  at: string
  kind: (typeof kinds)[number]
  recent: boolean
  later?: boolean
  message?: MyCard
  inProgress?: boolean
  line: () => ReactNode
  place?: 'home'
  preview: () => ReactNode
  search: () => { people: string[]; words: (string | undefined)[] }
}
export type Records = { data: ReturnType<typeof useThings>['records']; links: ReturnType<typeof useShared> }

const namesOf = (names: (string | undefined)[]) => names.filter((name): name is string => Boolean(name?.trim()))
function conversation(job: Job) {
  const turns = [job, ...(job.talked ?? [])]
  const rows = turns.flatMap((turn) => turn.rows ?? [])
  return {
    people: namesOf(rows.map((row) => row.who)),
    words: [
      ...turns.flatMap((turn) => [
        turn.asked,
        turn.says,
        ...(turn.looked ?? []).flatMap((item) => [item.app, item.account]),
      ]),
      ...rows.flatMap((row) => [row.what, row.app, row.when]),
      ...didOf(job).flatMap((step) => [step.says, step.app, step.account]),
    ],
  }
}

// Home uses just the first few recent entries. Only Library indexes full
// transcripts, and only visible rows need React elements.
export function savedEntries({ data: { things, files, jobs, cards, removed }, links }: Records) {
  const entries: Entry[] = []
  for (const thing of things.filter(isKind('note')))
    entries.push({
      id: thing.id,
      recent: !isDraft(thing),
      at: thing.madeAt,
      kind: thing.body.to === undefined ? 'Notes' : 'Letters and messages',
      search: () => ({ words: [thing.words], people: namesOf([thing.body.to]) }),
      line: () => <ThingLine thing={thing} />,
      ...(!thing.body.went && { place: 'home' as const }),
      preview: () => (
        <>
          <b>{thing.body.to || 'Note'}</b>
          <span className="tray-paper">
            <NoteMark to={thing.body.to} />
            <span dir="auto">{thing.words}</span>
          </span>
        </>
      ),
    })
  for (const thing of things.filter(isKind('talk')))
    entries.push({
      id: thing.id,
      recent: true,
      at: thing.madeAt,
      kind: 'Talks and calls',
      search: () => ({
        people: namesOf(thing.body.people.map((one) => one.name)),
        words: [
          thing.words,
          thing.body.app,
          thing.body.agreed?.short,
          ...thing.body.lines.flatMap((one) => [one.words, one.english, one.theirs]),
        ],
      }),
      line: () => <TalkLine thing={thing} />,
      preview: () => (
        <>
          <b>{thing.words}</b>
          <span className="tray-paper">
            <TalkMark talk={thing.body} />
            <span dir="auto">{thing.body.agreed?.short || thing.body.lines[0]?.words}</span>
          </span>
        </>
      ),
    })
  const receipts = cards.filter(isOver)
  for (const card of receipts)
    entries.push({
      id: card.id,
      recent: true,
      message: card.correspondence ? card : undefined,
      at: card.stoodAt,
      kind: isSend(card) ? 'Letters and messages' : 'Things I did',
      search: () => ({
        people: namesOf(card.to.flatMap(({ called, name }) => (called ? [called, name] : [name]))),
        words: [
          card.words,
          titleOf(card),
          card.about,
          card.app,
          card.account,
          ...card.to.map((reader) => reader.address),
        ],
      }),
      line: () => <CardLine card={card} in="library" />,
      preview: () => (
        <>
          <b>{titleOf(card)}</b>
          <span className="tray-paper">
            <CardMark card={card} />
            <span dir="auto">{card.words || card.about}</span>
          </span>
        </>
      ),
    })
  const shown = shownOf(files)
  for (const file of shown)
    entries.push({
      id: file.id,
      recent: true,
      at: file.madeAt,
      kind: 'Things I made',
      search: () => ({ people: [], words: [file.name, file.asked, whatIs(file.kind), 'Kakite'] }),
      line: () => <MadeLine file={file} all={files} />,
      preview: () => (
        <>
          <b>{file.name}</b>
          <span className="tray-paper made">
            <Look file={file} />
          </span>
        </>
      ),
    })
  // Changed since, or picked among three: it's still the one thing, so what it began as doesn't come back beside it.
  const visible = new Set(shown.flatMap((file) => wholeOf(file, files)).map(({ id }) => id))
  const sent = new Map(receipts.filter((card) => card.stands === 'sent').map((card) => [card.id, card.group]))
  for (const [id, group] of removed) sent.set(id, group)
  for (const job of jobs) {
    // All it did was make these, and they're here themselves.
    const isThere = madeNow(job, files)?.of.every(({ id }) => visible.has(id)) ?? false
    if (represented(job, visible, sent) || (isThere && !saysMore(job))) continue
    const later = goesOnLater(job)
    entries.push({
      id: job.id,
      later,
      inProgress: job.stands === 'going',
      recent: job.stands === 'done' && !isThere,
      at: later && job.wakesAt ? job.wakesAt : job.stoodAt,
      kind: savedAction(job) ? 'Things I did' : 'Answers',
      search: () => conversation(job),
      line: () => <JobLine job={job} in="library" />,
      place: 'home',
      preview: () => (
        <>
          <b dir="auto">{job.asked}</b>
          <span className="tray-paper">
            <JobMark job={job} />
            <span dir="auto">{job.says || job.rows?.[0]?.what}</span>
          </span>
        </>
      ),
    })
  }
  for (const link of links)
    entries.push({
      id: link.id,
      recent: true,
      at: link.madeAt,
      kind: 'Signed links',
      search: () => ({ people: [], words: [link.words, 'Signed link'] }),
      line: () => <SharedLine shared={link} />,
      preview: () => (
        <>
          <b>Signed link</b>
          <span className="tray-paper">
            <Link2 size={24} aria-hidden />
            <span dir="auto">{link.words}</span>
          </span>
        </>
      ),
    })
  return entries.toSorted((a, b) => b.at.localeCompare(a.at))
}
