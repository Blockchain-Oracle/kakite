import { newestOf, type Job } from '@kakite/core/kept/job'
import type { KeptTalk } from '@kakite/core/kept/talk'
import { Check, CircleAlert, Clock, Globe, Hand, MessageCircleQuestion, Send, Undo2, Users } from 'lucide-react'
import { outcome, savedSources } from '@kakite/core/kept/outcome'
import { AppMark } from './app-mark.tsx'
import { Face } from './face.tsx'

const visibleMarks = 3
const hour = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })

/** Home, Library and the open record must agree, even when two providers
 * contributed to the answer. A scheduled job is identified by its time. */
export function JobMark({ job }: { job: Job }) {
  if (job.stands === 'waits' && job.wakesAt) {
    return (
      <span className="record-mark scheduled">
        <time dateTime={job.wakesAt}>{hour.format(new Date(job.wakesAt))}</time>
      </span>
    )
  }
  const apps = savedSources(job)
  if (apps.length) {
    const label = apps.map(({ app, accounts }) => [app, ...accounts].join(', ')).join(' and ')
    return (
      <span
        className="record-mark"
        role="img"
        aria-label={label}
        title={label}
        data-count={Math.min(apps.length, visibleMarks)}
      >
        {apps.slice(0, visibleMarks).map(({ app, logo }) => (
          <AppMark key={JSON.stringify([app, logo])} name={app} app={logo} />
        ))}
      </span>
    )
  }
  if (job.stands === 'going')
    return (
      <span className="mark">
        <span className="spinner" aria-label="Thinking" />
      </span>
    )
  const { failed, waiting, undone } = outcome(job)
  const changes = newestOf(job).filter((step) => !step.looks)
  const Icon =
    failed || job.stands === 'stuck'
      ? CircleAlert
      : waiting || job.stands === 'waits'
        ? Clock
        : undone || changes.some((step) => step.dropped)
          ? Undo2
          : changes.some((step) => step.stands === 'done')
            ? Check
            : job.links?.length
              ? Globe
              : job.looked?.length || job.talked?.length || job.stands !== 'done'
                ? MessageCircleQuestion
                : Hand
  return (
    <span className="record-mark">
      <span className={Icon === Hand ? 'mark asked-mark' : 'mark'}>
        <Icon size={21} aria-hidden />
      </span>
    </span>
  )
}

export function NoteMark({ to }: { to: string | undefined }) {
  if (to === undefined)
    return (
      <span className="record-mark" aria-hidden>
        <span className="note-paper">
          <i />
          <i />
          <i />
        </span>
      </span>
    )
  return /^\p{Lu}/u.test(to.trim()) ? (
    <Face name={to} />
  ) : (
    <span className="mark">
      <Send size={20} aria-hidden />
    </span>
  )
}

export function TalkMark({ talk }: { talk: KeptTalk }) {
  const people = talk.people.slice(0, visibleMarks)
  if (!people.length)
    return (
      <span className="mark">
        <Users size={21} aria-hidden />
      </span>
    )
  return (
    <span className="record-mark" aria-hidden data-count={people.length}>
      {people.map((person) => (
        <Face key={person.id} name={person.name || String(person.id)} />
      ))}
    </span>
  )
}
