'use client'

import { type ReactNode, useState } from 'react'
import type { Language } from '@app/core/i18n'
import { frameWords } from '@app/core/i18n/frame'
import type { MemoryWords } from '@app/core/i18n/memory'
import type { Line } from '@app/core/memory/contract'
import { TextButton } from '../components/button'
import { useToday } from '../hooks/use-today'
import { type LineAct, LineRow } from './line-row'

const FEW = 6
const newest = (a: Line, b: Line) => b.at - a.at
const soonest = (a: Line, b: Line) => (a.day ?? '9').localeCompare(b.day ?? '9') || (a.time ?? '').localeCompare(b.time ?? '') || newest(a, b)

type KnowsViewProps = {
  lines: readonly Line[]
  /** Looking for something: everything that fits is shown, done and gone by as well. */
  isFinding?: boolean
  language: Language
  words: MemoryWords
  act: Omit<LineAct, 'see'>
  /** The sentence it came from, where that's still here. */
  seeFrom: (line: Line) => (() => void) | undefined
}

/** What's still open first, then what's coming, then who and what. */
export function KnowsView({ lines, isFinding = false, language, words, act, seeFrom }: KnowsViewProps) {
  const [openId, setOpenId] = useState<string>()
  const [showsAll, setShowsAll] = useState(false)
  /** Ticked off a moment ago, so it stays where it is until they leave. */
  const [justDone, setJustDone] = useState<readonly string[]>([])
  const { kept: days } = frameWords(language)
  const today = useToday()

  const some = (is: (line: Line) => boolean, by = newest) => lines.filter(is).toSorted(by)
  const open = some(({ id, kind, done }) => kind === 'promise' && (isFinding || done === undefined || justDone.includes(id)), soonest)
  const ahead = some(({ kind, day }) => kind === 'date' && (isFinding || (day !== undefined && day >= today)), soonest)
  const people = some(({ kind }) => kind === 'person' || kind === 'manner').toSorted((a, b) => (a.who[0] ?? '').localeCompare(b.who[0] ?? '') || a.kind.localeCompare(b.kind) * -1)
  const facts = some(({ kind }) => kind === 'fact')
  const moments = some(({ kind }) => kind === 'moment')

  const row = (line: Line) => (
    <LineRow
      key={line.id}
      line={line}
      language={language}
      words={words}
      days={days}
      isOpen={openId === line.id}
      onOpen={() => setOpenId(openId === line.id ? undefined : line.id)}
      act={{
        ...act,
        see: seeFrom(line),
        change: (next) => {
          if (next.done !== undefined) setJustDone((before) => [...before, next.id])
          act.change(next)
        },
      }}
    />
  )
  const list = (all: readonly Line[]) => <ul>{all.map(row)}</ul>

  return (
    <>
      {open.length > 0 && (
        <Part name={words.toDo}>
          {[...Map.groupBy(open, ({ who }) => who[0] ?? '')].map(([name, theirs]) => {
            const { you = [], them = [], asked = [] } = Object.groupBy(theirs, ({ by = 'you', said }) => (by === 'you' && said === 'them' ? 'asked' : by))
            return (
              <section key={name} aria-label={name || words.toDo} className="owed">
                {name && <h3 className="text-card font-semibold">{name}</h3>}
                <Side says={words.you} lines={you} row={row} hasName={name !== ''} />
                <Side says={words.asked} lines={asked} row={row} hasName={name !== ''} />
                <Side says={words.them} lines={them} row={row} hasName={name !== ''} />
              </section>
            )
          })}
        </Part>
      )}
      {ahead.length > 0 && <Part name={words.ahead}>{list(ahead)}</Part>}
      {people.length > 0 && <Part name={words.people}>{list(people)}</Part>}
      {facts.length > 0 && <Part name={words.facts}>{list(facts)}</Part>}
      {moments.length > 0 && (
        <Part name={words.moments}>
          {list(showsAll ? moments : moments.slice(0, FEW))}
          {!showsAll && moments.length > FEW && (
            <TextButton onClick={() => setShowsAll(true)} className="mt-2 -ml-2">
              {words.more}
            </TextButton>
          )}
        </Part>
      )}
    </>
  )
}

const Side = ({ says, lines, row, hasName }: { says: string; lines: readonly Line[]; row: (line: Line) => ReactNode; hasName: boolean }) =>
  lines.length > 0 && (
    <div className={hasName ? 'owed-side pt-2.5' : 'pt-1'}>
      <p className="text-body text-ink-quiet">{says}</p>
      <ul>{lines.map(row)}</ul>
    </div>
  )

const Part = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name} className="mt-9 first-of-type:mt-6">
    <h2 className="mb-2 text-body font-semibold text-ink-quiet">{name}</h2>
    {children}
  </section>
)
