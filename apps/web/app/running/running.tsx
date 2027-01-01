'use client'
// The page for whoever runs Kakite, once in the morning: does it work, what's left, what broke.
import { MICROS_IN_A_DOLLAR, SERVICES, type Limit, type Service } from '@kakite/core/limits'
import type { Running as Now } from '@kakite/server/running'
import { asFault } from '@kakite/core/faults'
import { ask } from '@kakite/ui/engine/ask'
import { EngineProvider } from '@kakite/ui/use/provider'
import { useNote } from '@kakite/ui/use/note'
import { NoteAround } from '@kakite/ui/frame/note'
import { Button } from '@kakite/ui/parts/button'
import { Empty, Loading } from '@kakite/ui/parts/empty'
import { Setting, SwitchSetting } from '@kakite/ui/parts/switch'
import { CloseIt, Window } from '@kakite/ui/parts/window'
import { agoOf } from '@kakite/core/when'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Hand } from 'lucide-react'
import { useState } from 'react'
import { useEngine } from '@kakite/ui/use/provider'
import { useMe } from '@kakite/ui/use/me'

const ADDRESS = '/api/running'
const RUNNING = ['running']
const LOOK_AGAIN_MS = 60_000
const HOUR = 3_600,
  MINUTE = 60

type Change = { limit: Limit; value: number } | { service: Service; stopped: boolean }
type Counts = Now['limits'][number]['counts']

/** How each limit is shown and typed: hours and minutes, dollars, or a plain number. */
const UNITS: Record<Counts, { of: number; says: string }> = {
  seconds: { of: MINUTE, says: 'minutes' },
  dollars: { of: MICROS_IN_A_DOLLAR, says: 'dollars' },
  places: { of: 1, says: 'at once' },
}
const spoken = (value: number, counts: Counts) => {
  if (counts === 'dollars') return `$${value / MICROS_IN_A_DOLLAR}`
  if (counts === 'places') return `${value}`
  return value >= HOUR ? `${+(value / HOUR).toFixed(1)} h` : `${Math.round(value / MINUTE)} min`
}

export const Running = () => (
  <EngineProvider>
    <NoteAround>
      <Page />
    </NoteAround>
  </EngineProvider>
)

function Page() {
  const engine = useEngine()
  const note = useNote()
  const { data: me } = useMe()
  const [task, setTask] = useState<'faults' | Limit>()
  const { data: now, error } = useQuery({
    queryKey: RUNNING,
    queryFn: () => ask<Now>(ADDRESS),
    refetchInterval: LOOK_AGAIN_MS,
  })
  const { mutateAsync } = useMutation({
    mutationFn: (change: Change) =>
      ask<Now>(ADDRESS, { method: 'POST', body: change, ...(me?.person && { as: me.person.id }) }),
    onSuccess: (after) => engine.asks.setQueryData(RUNNING, after),
  })
  const change = async (what: Change, says: string) => {
    try {
      await mutateAsync(what)
      note({ words: says })
    } catch (wrong) {
      note({ words: asFault(wrong).says })
    }
  }

  return (
    <main className="running">
      <header>
        <Hand size={24} strokeWidth={2.2} aria-hidden />
        Kakite
      </header>
      {!now && (error ? <Empty title={asFault(error).says} /> : <Loading />)}
      {now && (
        <>
          <h1>{headline(now)}</h1>
          <h2 className="part">Working now</h2>
          <Signing {...now.signing} />
          {now.services.map(({ service, name, works, says, stopped }) => (
            <SwitchSetting
              key={service}
              name={name}
              why={stopped ? 'Stopped. People see “not right now”' : works ? says : `Not working. ${says}`}
              on={!stopped}
              change={(on) => change({ service, stopped: !on }, on ? `${name} is on again` : `${name} is stopped`)}
            />
          ))}

          {now.left.map(({ what, name, left, of, days }) => (
            <Setting
              key={what}
              name={`Money at ${name}`}
              why={`${dollars(left)}${of === undefined ? '' : ` of ${dollars(of)}`} left`}
            >
              <b>{days === null ? '' : daysOf(days)}</b>
            </Setting>
          ))}

          <h2 className="part">Today</h2>
          <Setting
            name={now.today.people === 1 ? '1 person' : `${now.today.people} people`}
            why={`${now.today.back} of them came back`}
          >
            {null}
          </Setting>
          <Setting name={`$${(now.today.micros / MICROS_IN_A_DOLLAR).toFixed(2)}`} why="Spent today">
            {null}
          </Setting>
          <Setting
            name={
              now.faults.length
                ? `${now.faults.length} ${now.faults.length === 1 ? 'kind' : 'kinds'} of trouble`
                : 'Nothing broke'
            }
            why={now.faults[0] ? `Last one: ${agoOf(now.faults[0].last)}` : 'In the last 7 days'}
          >
            {now.faults.length > 0 && (
              <Button look="plain" onClick={() => setTask('faults')}>
                See them
              </Button>
            )}
          </Setting>

          <h2 className="part">If something goes wrong</h2>
          <Setting name="A locked copy of everything" why={copySays(now.copy)}>
            {null}
          </Setting>
          <Setting name="Somebody outside looks if Kakite answers" why={watchSays(now.watch)}>
            {null}
          </Setting>

          <h2 className="part">Limits</h2>
          {now.limits.map(({ name, says, counts, value }) => (
            <Setting key={name} name={says} why={spoken(value, counts)}>
              <Button look="plain" aria-label={`Change: ${says}`} onClick={() => setTask(name)}>
                Change
              </Button>
              {task === name && (
                <ChangeLimit
                  says={says}
                  counts={counts}
                  value={value}
                  close={() => setTask(undefined)}
                  change={async (to) => {
                    await change({ limit: name, value: to }, 'It holds from now on')
                    setTask(undefined)
                  }}
                />
              )}
            </Setting>
          ))}

          <Window title="What broke" open={task === 'faults'} close={() => setTask(undefined)}>
            <ul className="faults">
              {now.faults.map(({ service, code, release, times, since }) => (
                <li key={service + code + release}>
                  <b>
                    {SERVICES[service as Service] ?? 'Kakite'}: {code}
                  </b>
                  <small>
                    {times === 1 ? 'Once' : `${times} times`}, since {agoOf(since)}
                  </small>
                </li>
              ))}
            </ul>
            <div className="end">
              <CloseIt />
            </div>
          </Window>
        </>
      )}
    </main>
  )
}

const MEGABYTE = 1_000_000
const dollars = (micros: number) => `$${(micros / MICROS_IN_A_DOLLAR).toFixed(2)}`
const daysOf = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`
function copySays({ at, size, isOld, hasPlace }: Now['copy']) {
  if (!hasPlace) return 'Not made: there’s no place for it yet'
  if (!at) return 'None yet. The first one is made within ten minutes'
  return isOld
    ? `The last one is old: ${agoOf(at)}. See what broke`
    : `${agoOf(at)}, ${Math.max(0.1, (size ?? 0) / MEGABYTE).toFixed(1)} MB. One every night, for 14 days`
}
function watchSays(watch: Now['watch']) {
  if (!watch) return 'Not set up yet'
  return watch.isAway
    ? `It stopped looking. The last time: ${agoOf(watch.at)}`
    : `Every minute. The last time: ${agoOf(watch.at)}`
}

function headline({ services, signing }: Now) {
  const broken = services.filter((one) => !one.works && !one.stopped)
  const works = broken.length ? `${broken.length} of ${services.length} aren’t working.` : 'Everything works.'
  return signing.days === null ? works : `${works} ${signing.days} days of signing left.`
}

function Signing({ people, tests, of, days }: Now['signing']) {
  const used = people + tests
  return (
    <Setting
      name="Signing hours"
      why={`${(used / HOUR).toFixed(1)} of ${of / HOUR} in 30 days. People ${(people / HOUR).toFixed(1)}, our tests ${(tests / HOUR).toFixed(1)}`}
    >
      <span className="meter">
        <i style={{ width: `${Math.min(100, (used / of) * 100)}%` }} />
      </span>
      <b>{days === null ? '' : `${days} days`}</b>
    </Setting>
  )
}

type ChangeLimitProps = {
  says: string
  counts: Counts
  value: number
  close: () => void
  change: (to: number) => Promise<void>
}

function ChangeLimit({ says, counts, value, close, change }: ChangeLimitProps) {
  const unit = UNITS[counts]
  const [typed, setTyped] = useState(String(value / unit.of))
  const to = Math.round(Number(typed) * unit.of)
  return (
    <Window title={says} open close={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void change(to)
        }}
      >
        <label className="field">
          In {unit.says}
          <input
            type="number"
            min={0}
            step="any"
            required
            inputMode="decimal"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </label>
        <div className="end">
          <Button type="submit" disabled={!Number.isFinite(to) || typed === ''}>
            Change it
          </Button>
          <Button look="plain" onClick={close}>
            Leave it
          </Button>
        </div>
      </form>
    </Window>
  )
}
