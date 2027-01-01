// One app you connected, on the right: what I did there, what I may do there, and the way out.
import { isOwn, needsThem, type App, type Does } from '@kakite/core/apps/app'
import { isGoing } from '@kakite/core/cards/card'
import { asFault } from '@kakite/core/faults'
import { didOf } from '@kakite/core/kept/job'
import { addressOf } from '@kakite/core/places'
import { useState, type FormEvent } from 'react'
import { exampleFor } from '../../data/app-examples.ts'
import { usable } from '@kakite/core/apps/app'
import { useToApps } from '../../use/apps.ts'
import { useThings } from '../../use/things.ts'
import { CardMark } from '../../moments/card-head.tsx'
import { CONNECT, plain } from '../../frame/connect.tsx'
import { useNote } from '../../use/note.ts'
import { AppMark } from '../../parts/app-mark.tsx'
import { Button } from '../../parts/button.tsx'
import { Field } from '../../parts/field.tsx'
import { Choice } from '../../parts/pick.tsx'
import { SideHead } from '../../parts/side.tsx'
import { Setting, SwitchSetting } from '../../parts/switch.tsx'
import { Tabs } from '../../parts/tabs.tsx'
import { dayOf, timeOf } from '@kakite/core/when'
import { Go, useWhere } from '../../parts/which-window.tsx'
import { CloseIt, Window } from '../../parts/window.tsx'
import { AppRules } from '../app-rules.tsx'
import { TryExample } from '../directory.tsx'
import { Accounts, again, groupOf, markOf, under, useOwnAgain } from './about-app.tsx'
import { useWays } from '../../use/me.ts'

const MOST_DID = 12
const pages = new Map([
  ['gmail', 'https://mail.google.com/'],
  ['googlecalendar', 'https://calendar.google.com/'],
  ['notion', 'https://www.notion.so/'],
  ['slack', 'https://app.slack.com/'],
  ['todoist', 'https://app.todoist.com/'],
  ['googledrive', 'https://drive.google.com/'],
  ['googledocs', 'https://docs.google.com/'],
  ['outlook', 'https://outlook.live.com/'],
  ['trello', 'https://trello.com/'],
  ['dropbox', 'https://www.dropbox.com/'],
])

function Activity({ app }: { app: App }) {
  const { jobs, cards, removed, stale } = useThings(),
    example = exampleFor(app, useWays().apps)
  const messages = new Map(
    cards.filter((card) => card.logo === app.app && card.to.length).map((card) => [card.id, card]),
  )
  const activity = jobs
    .flatMap((job) =>
      didOf(job)
        .filter(
          (step) =>
            step.at === app.id &&
            !(step.card && removed.get(step.card) === job.id) &&
            (step.stands === 'done' || step.stands === 'undone'),
        )
        .toReversed()
        .map((step) => {
          const paired = step.card ? messages.get(step.card) : undefined
          const card = paired?.group === job.id ? paired : undefined
          return { step, job: job.id, card, when: card?.stoodAt ?? job.stoodAt }
        }),
    )
    .toSorted((a, b) => Date.parse(b.when) - Date.parse(a.when))
  if (!activity.length)
    return (
      <div className="app-first">
        <p>Nothing yet.</p>
        {example && (
          <>
            <p>You could sign</p>
            <blockquote>{example}</blockquote>
            <TryExample app={app} disabled={stale} />
          </>
        )}
      </div>
    )
  return (
    <>
      <ol className="app-log">
        {activity.slice(0, MOST_DID).map(({ step, job, card, when }) => (
          <li key={job + step.id}>
            <header>
              {card ? <CardMark card={card} /> : <AppMark app={markOf(app)} name={app.name} />}
              <b>{step.stands === 'undone' ? 'Undone' : (card?.to[0]?.name ?? dayOf(when))}</b>
              <time dateTime={when}>
                {dayOf(when) === 'Today' ? '' : dayOf(when) + ', '}
                {timeOf(when)}
              </time>
            </header>
            <p dir="auto">{card?.words || step.says}</p>
            <Go to={['library', card?.id ?? job]}>Open in Library</Go>
            {step.link?.startsWith('https://') && (
              <a href={step.link} target="_blank" rel="noreferrer">
                Open in {app.name}
              </a>
            )}
          </li>
        ))}
      </ol>
      {activity.length > MOST_DID && (
        <Go className="link" to={['library']}>
          Everything older is in your Library.
        </Go>
      )}
    </>
  )
}

export function OneApp({ app, section, close }: { app: App; section: string | undefined; close: () => void }) {
  const { id, name, uses, does, called, stands } = app,
    { apps, cards } = useThings()
  const toApps = useToApps(),
    tell = useNote(),
    { go } = useWhere()
  const [leaves, setLeaves] = useState(false),
    [names, setNames] = useState(false)
  const own = isOwn(app)
  const act = (asked: Parameters<typeof toApps>[0]) =>
    void toApps(asked).catch((error) => tell({ words: asFault(error).says }))
  const accounts = apps.filter((item) => item.id === id || (groupOf(item) === groupOf(app) && usable(item)))
  const waits = cards.some((card) => card.app === name && (card.stands === 'waiting' || isGoing(card)))
  const page = !own && pages.get(app.app)
  const direct = section === 'disconnect' && stands !== 'off'
  const change = (tab: string) => go(addressOf('apps', id, tab), true)
  const dismiss = () => {
    setLeaves(false)
    if (direct) change('permissions')
  }
  const trouble = (stands !== 'works' || needsThem(app)) && <Trouble app={app} />
  return (
    <>
      <SideHead
        picture={<AppMark app={markOf(app)} name={name} />}
        name={name}
        about={<Accounts app={app} accounts={accounts} />}
      />
      <Tabs
        name={`${name} details`}
        on={section === 'history' ? 'history' : 'permissions'}
        go={change}
        tabs={[
          {
            id: 'history',
            says: 'What I did',
            shows: (
              <>
                {trouble}
                <Activity app={app} />
              </>
            ),
          },
          {
            id: 'permissions',
            says: 'What I may do',
            shows: (
              <>
                {trouble}
                <AppRules app={app} />
                {own && <p className="tip">Nobody has checked this app. I ask before each change.</p>}
                {does && does.length > 0 && (
                  <ItCan
                    does={does}
                    trust={(on, which) => act({ do: 'trust', id, on, prints: which.map(({ print }) => print) })}
                  />
                )}
                {uses.length > 0 && (
                  <>
                    <h3>What you use it for</h3>
                    <ul>
                      {uses.map((use) => (
                        <li key={use} className="app-use">
                          <span dir="auto">{use}</span>{' '}
                          <button type="button" className="link" onClick={() => act({ do: 'unuse', id, use })}>
                            Stop keeping it
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {(accounts.length > 1 || called) && (
                  <Button look="plain" onClick={() => setNames(true)}>
                    {called ? 'Change its name' : 'Give this one a name'}
                  </Button>
                )}
              </>
            ),
          },
        ]}
      />
      <footer>
        {page && (
          <a href={page} target="_blank" rel="noreferrer">
            Open {name}
          </a>
        )}
        {!own && stands === 'works' && <Go to={['apps', CONNECT, app.app]}>Add an account</Go>}
        <button type="button" onClick={() => setLeaves(true)}>
          {stands === 'off'
            ? 'Forget it'
            : accounts.length > 1
              ? 'Disconnect ' + (called ?? app.who ?? name)
              : 'Disconnect'}
        </button>
      </footer>
      <Off
        app={app}
        open={leaves || direct}
        waits={waits}
        close={dismiss}
        off={(forget) => {
          dismiss()
          void toApps({ do: 'off', id, forget })
            .then(() => {
              tell({ words: stands === 'off' ? `I’ve forgotten ${name}` : `${name} is disconnected` })
              close()
            })
            .catch((error) => tell({ words: asFault(error).says }))
        }}
      />
      <Window title="What do you call this one?" open={names} close={() => setNames(false)}>
        <Name
          now={called ?? ''}
          keep={(to) => {
            setNames(false)
            act({ do: 'set', id, called: to })
          }}
        />
      </Window>
    </>
  )
}

function Trouble({ app }: { app: App }) {
  const { goes, busy } = useOwnAgain(app)
  return (
    <div className="says-so">
      <p>
        <b>{under(app)}.</b>{' '}
        {app.stands === 'off'
          ? 'What you allowed there is still here.'
          : usable(app)
            ? 'You can still use it until then.'
            : 'Until you sign in again, I can’t do anything there.'}
      </p>
      <div className="gap">
        {isOwn(app) ? (
          <Button busy={busy} onClick={() => void goes()}>
            Sign in again
          </Button>
        ) : (
          <Go className="btn" to={['apps', ...again(app)]}>
            {app.stands === 'off' ? 'Connect it again' : 'Sign in again'}
          </Go>
        )}
      </div>
    </div>
  )
}

const IN_SIGHT = 6,
  LOOKS = [
    ['ask', 'Ask me'],
    ['looks', 'Don’t ask'],
  ] as const
/** What an app they added says about itself. Saying that something only looks is up to them, for all of those at once or one by one. */
function ItCan({ does, trust }: { does: Does[]; trust: (on: boolean, which: Does[]) => void }) {
  const [isOpen, setIsOpen] = useState(does.length <= IN_SIGHT),
    looks = does.filter((one) => one.looks),
    rest = does.length - looks.length,
    trusted = looks.filter((one) => one.trusted).length,
    changed = does.filter((one) => one.changed)
  return (
    <>
      <h2 className="part">What it says it can do</h2>
      {looks.length > 0 && (
        <Setting
          name={looks.length === 1 ? 'One thing that only looks' : `${looks.length} things that only look`}
          why={
            changed.length
              ? `It changed ${changed.length === 1 ? `“${plain(changed[0]!.name)}”` : `${changed.length} of them`} since, so I ask again.`
              : 'So it says. Do you believe it? Then I don’t have to ask each time.'
          }
        >
          <Choice
            name="Things that only look"
            of={LOOKS}
            now={trusted === looks.length ? 'looks' : trusted ? 'some' : 'ask'}
            change={(to) => trust(to === 'looks', looks)}
          />
        </Setting>
      )}
      {rest > 0 && (
        <Setting name={rest === 1 ? 'One thing that changes something' : `${rest} things that may change something`}>
          <span className="soft small">I ask each time</span>
        </Setting>
      )}
      {isOpen ? (
        <div className="its">
          {does.map((one) => (
            <Setting key={one.name} name={plain(one.name)} why={one.says}>
              {one.changes ? (
                <span className="soft small">I ask each time</span>
              ) : (
                <Choice
                  name={plain(one.name)}
                  of={LOOKS}
                  now={one.trusted ? 'looks' : 'ask'}
                  change={(to) => trust(to === 'looks', [one])}
                />
              )}
            </Setting>
          ))}
        </div>
      ) : (
        <p className="gap">
          <Button look="plain" onClick={() => setIsOpen(true)}>
            See each one
          </Button>
        </p>
      )}
    </>
  )
}

/** Google ends every key at once when one is taken back there, so there I only delete mine. */
const isGoogles = ({ app }: App) => app.startsWith('google') || app === 'gmail' || app === 'youtube'
const GOOGLES_PAGE = 'https://myaccount.google.com/connections'
function Off({
  app,
  open,
  waits,
  close,
  off,
}: {
  app: App
  open: boolean
  waits: boolean
  close: () => void
  off: (forget: boolean) => void
}) {
  const isOff = app.stands === 'off',
    [forget, setForget] = useState(false)
  if (isOff)
    return (
      <Window title={`Forget ${app.name}?`} open={open} close={close}>
        <p>What you allowed there and what you used it for is gone then.</p>
        <div className="end">
          <Button onClick={() => off(true)}>Forget it</Button>
          <Button look="plain" onClick={close}>
            Keep it
          </Button>
        </div>
      </Window>
    )
  return (
    <Window title={`Disconnect ${app.name}?`} open={open} close={close}>
      <p>
        I give my key back. What I sent and made there stays where it is.
        {waits && ' What’s waiting to go out there won’t go.'}
      </p>
      {isGoogles(app) && (
        <p className="small">
          Google also has its own list of who’s let in. There you can take it off for all your Google apps at once.{' '}
          <a className="link" href={GOOGLES_PAGE} target="_blank" rel="noreferrer">
            Google’s list
          </a>
        </p>
      )}
      <SwitchSetting
        name="Also forget what I know about it"
        why="What you allow there, and what you use it for"
        on={forget}
        change={setForget}
      />
      <div className="end">
        <Button onClick={() => off(forget)}>Disconnect</Button>
        <Button look="plain" onClick={close}>
          Keep it
        </Button>
      </div>
    </Window>
  )
}

function Name({ now, keep }: { now: string; keep: (name: string) => void }) {
  const [words, setWords] = useState(now)
  return (
    <form
      className="fields"
      onSubmit={(form: FormEvent) => {
        form.preventDefault()
        keep(words.trim())
      }}
    >
      <Field name="Its name" value={words} change={setWords} placeholder="Work" maxLength={40} autoComplete="off" />
      <div className="end">
        <Button type="submit">Save</Button>
        <CloseIt says="Not now" />
      </div>
    </form>
  )
}
