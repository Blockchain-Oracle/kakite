// “Check my Gmail.”: who wrote, newest first. One of them open is a letter, and what you sign next is your answer to it.
import { leavesLetter, letterCalled } from '@kakite/core/inbox/which-letter'
import type { Thread } from '@kakite/core/inbox/thread'
import { lastOf } from '@kakite/core/inbox/who-wrote'
import { listed } from '@kakite/core/listed'
import { shortWhen } from '@kakite/core/when'
import { use, useState } from 'react'
import type { Looks, Place } from '../engine/inbox.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { useHint, useInFront } from '../frame/shape-context.ts'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { apart } from '../parts/face.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useStore } from '../use/store.ts'
import { State } from './card-head.tsx'
import { Line } from './line.tsx'
import { toConnect } from './not-connected.tsx'
import { AtIt, TheirLetter } from './their-letter.tsx'

const NOTHING_MS = 6_000
const keyOf = ({ at, id }: Thread) => `${at} ${id}`

type Its = {
  its: Looks
  /** How they asked for it. */ words: string
  /** Their answer is on its way. If they put this away, it comes back by itself. */ begun?: (job: string) => void
  look: (job: string) => void
  done: () => void
}
export function Inbox({ its, words, begun, look, done }: Its) {
  const { places, threads } = useStore(its.now),
    [open, setOpen] = useState<string>(),
    onPaper = use(AnswerOnPaper),
    isLooking = places.some(({ is }) => is === 'looks'),
    wrong = places.filter(({ is }) => is === 'silent' || is === 'out'),
    // Nobody has to press the only one there is.
    only = !isLooking && !wrong.length && threads.length === 1 ? threads[0] : undefined,
    one = threads.find((thread) => keyOf(thread) === open) ?? only
  if (one)
    return (
      <TheirLetter
        key={keyOf(one)}
        thread={one}
        others={threads}
        pick={(at) => setOpen(keyOf(threads[at]!))}
        back={threads.length > 1 ? () => setOpen(undefined) : undefined}
        wasRead={its.wasRead}
        begun={begun}
        look={look}
        done={done}
      />
    )
  if (isLooking && onPaper && !threads.length) return <Looking words={words} places={places} done={done} />
  if (!isLooking && !threads.length) return <Nothing places={places} wrong={wrong} again={its.again} done={done} />
  return (
    <List
      places={places}
      threads={threads}
      isLooking={isLooking}
      wrong={wrong}
      again={its.again}
      pick={(at) => setOpen(keyOf(threads[at]!))}
      done={done}
    />
  )
}

const namesOf = (places: readonly Place[]) => listed([...new Set(places.map(({ name }) => name))])

/** On paper their own sentence stands there, with the line running under it. */
function Looking({ words, places, done }: { words: string; places: readonly Place[]; done: () => void }) {
  useInFront({
    said: () => undefined,
    heard: (said) => (leavesLetter(said) === 'close' ? (done(), '') : undefined),
  })
  return (
    <div className="reply job does" data-goes="" role="status">
      <div className="job-parts">
        <div className="job-part" data-is="now">
          <p className="part-says" dir="auto">
            <span>{words}</span>
          </p>
        </div>
      </div>
      <AtIt app={places[0]?.app} says={`Looking in ${namesOf(places)}`} stop={done} />
    </div>
  )
}

function List({
  places,
  threads,
  isLooking,
  wrong,
  again,
  pick,
  done,
}: {
  places: readonly Place[]
  threads: readonly Thread[]
  isLooking: boolean
  wrong: readonly Place[]
  again: (at: string) => void
  pick: (at: number) => void
  done: () => void
}) {
  const names = threads.map((thread) => lastOf(thread).by.name),
    colours = apart(names),
    [first] = names,
    hasSeveral = new Set(places.map(({ app }) => app)).size > 1
  useHint(first && !isLooking ? `Sign a name, like “${first}”` : undefined)
  useInFront({
    said: () => undefined,
    which: names,
    heard: (words) => {
      const at = letterCalled(words, threads)
      if (at !== undefined) pick(at)
      else if (leavesLetter(words) === 'close') done()
      else return undefined
      return ''
    },
  })
  return (
    <div className="reply hangs">
      <article className="letter approval inbox">
        <div className="who">
          <AppMark app={places[0]?.app} name={places[0]?.name ?? ''} />
          <span>
            <b>{namesOf(places)}</b>
          </span>
          <State status={isLooking ? 'Looking' : `${threads.length} from people`} reading={isLooking} />
        </div>
        {threads.length > 0 && (
          <div className="inbox-list">
            {threads.map((thread, i) => (
              <button key={keyOf(thread)} type="button" onClick={() => pick(i)}>
                <PersonMark name={names[i]!} colour={colours[i]} logo={hasSeveral ? thread.app : undefined} />
                <span>
                  <b dir="auto">{names[i]}</b>
                  <small dir="auto">{thread.about ?? lastOf(thread).words}</small>
                </span>
                <time dateTime={lastOf(thread).at}>{shortWhen(lastOf(thread).at)}</time>
              </button>
            ))}
          </div>
        )}
        {wrong.map((place) => (
          <Wrong key={place.at} place={place} again={again} isBeside />
        ))}
      </article>
    </div>
  )
}

function Nothing({
  places,
  wrong,
  again,
  done,
}: {
  places: readonly Place[]
  wrong: readonly Place[]
  again: (at: string) => void
  done: () => void
}) {
  const fine = places.filter((one) => !wrong.includes(one)),
    isPart = fine.some(({ is }) => is === 'partly'),
    [first] = places
  if (!first) return null
  if (wrong.length)
    return wrong.map((place, i) => (
      <Wrong
        key={place.at}
        place={place}
        again={again}
        isBeside={i > 0}
        small={
          i === wrong.length - 1 && fine.length
            ? `Nothing new from people in ${listed(fine.map(({ label }) => label))}.`
            : undefined
        }
        gone={done}
      />
    ))
  return (
    <div className="inbox-nothing">
      <Line
        says={isPart ? 'Nothing from people in the newest ones.' : 'Nothing new from people.'}
        // It says what's true: there's more than three pages of them, and nobody looked at all of it.
        small={isPart ? 'There’s more than I looked through.' : undefined}
        logo={<AppMark small app={first.app} name={first.name} />}
        lasts={NOTHING_MS}
        gone={done}
      />
    </div>
  )
}

/** One place where nothing came from. */
function Wrong({
  place: { at, app, name, label, is, why },
  again,
  small,
  isBeside,
  gone,
}: {
  place: Place
  again: (at: string) => void
  small?: string | undefined
  isBeside?: boolean
  gone?: () => void
}) {
  const { go } = useWhere(),
    logo = <AppMark small app={app} name={name} />
  return is === 'out' ? (
    <Line
      says={`${label} wants you to sign in again.`}
      small={small}
      logo={logo}
      isBeside={Boolean(isBeside)}
      stays="waits"
      gone={gone}
      acts={[{ says: 'Sign in', isMain: true, does: () => go(`/${toConnect({ app, id: at, name }).join('/')}`) }]}
    />
  ) : (
    <Line
      says={why ?? `${label} doesn’t answer.`}
      small={small}
      logo={logo}
      isBeside={Boolean(isBeside)}
      stays="waits"
      gone={gone}
      again={() => again(at)}
    />
  )
}
