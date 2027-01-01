// Connecting an app: what I can do there and what I can't, then its own page, then back. The same for every app, wherever it began.
import type { App } from '@kakite/core/apps/app'
import { asFault } from '@kakite/core/faults'
import { newJob, type Job } from '@kakite/core/kept/job'
import { Check, Clock, X } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type FormEvent } from 'react'
import { goThere, toApps, useCould, useToApps } from '../use/apps.ts'
import { device } from '../engine/device.ts'
import { useThings } from '../use/things.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Field } from '../parts/field.tsx'
import { CloseIt, Window } from '../parts/window.tsx'
import { useNote } from '../use/note.ts'
import { Own } from '../moments/sign-it.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useEngine } from '../use/provider.tsx'
import { useNoDoor } from '../use/mac-app.ts'
import { GET_IT } from '@kakite/core/device/mac-app'

/** Where it opens: over the Apps page, so it's one address on the web, on a phone and from over the Mac's screen. */
export const CONNECT = 'new',
  BY_ADDRESS = 'address'

/** What they asked for and still wait for. */
const waitsFor = (jobs: Job[], app: string) => jobs.find((job) => job.stands === 'asking' && job.needs?.app === app)

/** To its own page. In a browser that's right here, and it brings them back. An app opens their browser, and waits. */
function useGoes(app: string) {
  const does = useToApps(),
    [busy, setBusy] = useState(false),
    [wrong, setWrong] = useState(''),
    [away, setAway] = useState<string>(),
    [fresh] = useState(newJob),
    [id, setId] = useState<string>()
  const goes = async (asked: { had?: App | undefined }) => {
    const one = id ?? asked.had?.id ?? fresh
    setBusy(true)
    setWrong('')
    setId(one)
    try {
      const { to } = await does({ do: 'connect', id: one, app })
      if (!to) return
      // The page is leaving, so the button stays busy until it's gone.
      if (!goThere(to, app)) return
      setAway(to)
    } catch (error) {
      setWrong(asFault(error).says)
    }
    setBusy(false)
  }
  return {
    goes,
    busy,
    wrong,
    away,
    id,
    openAgain: () => {
      if (away) goThere(away, app)
    },
  }
}

export function Connect({ app, close }: { app: string; close: () => void }) {
  const { apps, jobs } = useThings(),
    { questions } = useEngine(),
    { data, error } = useCould(app),
    { go } = useWhere(),
    tell = useNote(),
    noDoor = useNoDoor()
  const its = data?.app ?? questions.listed(app),
    name = its?.name ?? 'this app'
  const waits = waitsFor(jobs, app),
    all = apps.filter((one) => one.app === app),
    had = all.find(({ id }) => id === waits?.needs?.id) ?? all.find(({ stands }) => stands !== 'works')
  const { goes, busy, wrong, away, id, openAgain } = useGoes(app),
    begun = apps.find((one) => one.id === (id ?? had?.id)),
    isAgain = had?.stands === 'broken'
  // In the browser it's done. What waited for it goes on, so that's what they see next.
  const isIn = away !== undefined && begun?.stands === 'works'
  useEffect(() => {
    if (!isIn) return
    tell({ words: `${name} is connected` })
    if (waits) go(`/home/${waits.id}`)
    else close()
  }, [isIn, name, waits, go, close, tell])

  if (error && !its)
    return (
      <Window title="I can’t find that app" open close={close}>
        <p>
          <Own>{asFault(error).says}</Own>
        </p>
        <div className="end">
          <Button look="plain" onClick={close}>
            Back to Apps
          </Button>
        </div>
      </Window>
    )
  // They came by an address of their own, and nobody here knows it yet. Nothing is offered before it's sure it can be done.
  if (!its) return null
  const picture = <AppMark app={app} name={name} />
  if (away !== undefined) {
    return (
      <Window title={`Sign in to ${name} there`} picture={picture} open close={close}>
        <p>Its page is open in your browser. When you’re done, it’s connected here.</p>
        <div className="end">
          <Button onClick={openAgain}>Open it again</Button>
          <Button look="plain" onClick={close}>
            Not now
          </Button>
        </div>
      </Window>
    )
  }
  if (its.how === 'not yet') {
    return (
      <Window title={name} picture={picture} open close={close}>
        <p>{noDoor.says}</p>
        <div className="end">
          {noDoor.isOffered && (
            <Button onClick={() => window.open(GET_IT, '_blank', 'noopener')}>Get Kakite for Mac</Button>
          )}
          <Button {...(noDoor.isOffered && { look: 'plain' })} onClick={close}>
            {noDoor.isOffered ? 'Not now' : 'Okay'}
          </Button>
        </div>
      </Window>
    )
  }
  const { looks = [], changes = [], many = 0 } = data?.can ?? {},
    shown = looks.length + changes.length
  return (
    <Window title={isAgain ? `Sign in to ${name} again` : `Connect ${name}`} picture={picture} open close={close}>
      <ul className="can">
        <li>
          <Check size={20} aria-hidden />
          <span>
            <b>Look there when you ask me to</b>
            {looks.length > 0 && <small>{looks.join(', ')}</small>}
          </span>
        </li>
        {!data || changes.length > 0 ? (
          <li>
            <Check size={20} aria-hidden />
            <span>
              <b>Do things there for you</b>
              {changes.length > 0 && (
                <small>
                  {changes.join(', ')}
                  {many > shown && `, and ${many - shown} more`}
                </small>
              )}
            </span>
          </li>
        ) : (
          <li className="no">
            <X size={20} aria-hidden />
            <span>Do things there. {name} only lets me look</span>
          </li>
        )}
        <li className="no">
          <X size={20} aria-hidden />
          <span>See your password</span>
        </li>
        <li className="no">
          <X size={20} aria-hidden />
          <span>Send or delete anything without your yes</span>
        </li>
      </ul>
      <p className="small">
        {its.how === 'key' ? (
          <>
            {name} has no page to sign in on. It asks for a key instead.{' '}
            {its.help && (
              <a className="link" href={its.help} target="_blank" rel="noreferrer">
                Where to find it
              </a>
            )}
          </>
        ) : (
          <>
            Composio carries it between {name} and me, so {name} may show that name.
          </>
        )}
      </p>
      {waits && (
        <p className="kept-line">
          <Clock size={19} aria-hidden />
          <span>
            Waiting: <b dir="auto">{waits.asked}</b>
          </span>
        </p>
      )}
      <p className="says bad" role="alert">
        {wrong}
      </p>
      <div className="end">
        <Button busy={busy} onClick={() => void goes({ had })}>
          Go to {name}
        </Button>
        <Button look="plain" onClick={close}>
          Not now
        </Button>
      </div>
    </Window>
  )
}

/** Any other app, by the address it has for assistants. */
export function AddOne({ close }: { close: () => void }) {
  const does = useToApps(),
    { go } = useWhere(),
    tell = useNote(),
    [address, setAddress] = useState(''),
    [key, setKey] = useState(''),
    [asksKey, setAsksKey] = useState(false)
  const [busy, setBusy] = useState(false),
    [wrong, setWrong] = useState(''),
    [found, setFound] = useState<App>(),
    [to, setTo] = useState<string>(),
    [isAway, setIsAway] = useState(false),
    [id] = useState(newJob)
  const act = async (work: () => Promise<void>) => {
    setBusy(true)
    setWrong('')
    try {
      await work()
    } catch (error) {
      setWrong(asFault(error).says)
    }
    setBusy(false)
  }
  const look = (form: FormEvent) => {
    form.preventDefault()
    void act(async () => {
      const got = await does({ do: 'add', id, address: address.trim(), ...(key.trim() && { key: key.trim() }) })
      setFound(got.apps[0])
      setTo(got.to)
      setAsksKey(got.asks === 'key')
    })
  }
  const signIn = () => {
    if (to && goThere(to, BY_ADDRESS)) setIsAway(true)
  }
  const keep = () =>
    void act(async () => {
      const { apps } = await does({ do: 'keep', id }),
        [its] = apps
      tell({ words: `${its?.name ?? 'It'} is connected` })
      go(`/apps/${id}`)
    })
  const { apps } = useThings(),
    isIn = isAway && apps.some((one) => one.id === id && one.stands === 'works')
  useEffect(() => {
    if (isIn) go(`/apps/${id}`)
  }, [isIn, go, id])

  if (found && !asksKey) {
    const { name, host, does: all = [] } = found
    return (
      <Window title={name} open close={close}>
        {host !== name && <p>{host}</p>}
        {to ? (
          <p className="small">
            {isAway
              ? 'Its page is open in your browser. When you’re done, it’s connected here.'
              : `It wants you to sign in first, at ${new URL(to).host}. What you allow there, ${host} gets.`}
          </p>
        ) : (
          <>
            <p className="small">I found {all.length === 1 ? 'one thing' : `${all.length} things`} I could do there.</p>
            <ul className="can">
              {all.slice(0, MOST_SHOWN).map((one) => (
                <li key={one.name}>
                  <Check size={20} aria-hidden />
                  <span>
                    <b dir="auto">{plain(one.name)}</b>
                    <small className="two-lines" dir="auto">
                      {one.says}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="small">Nobody has checked this app. So I ask you before each thing I do there.</p>
        <p className="says bad" role="alert">
          {wrong}
        </p>
        <div className="end">
          {to ? (
            <Button onClick={signIn}>{isAway ? 'Open it again' : 'Sign in there'}</Button>
          ) : (
            <Button busy={busy} onClick={keep}>
              Use it
            </Button>
          )}
          <Button look="plain" onClick={close}>
            Not now
          </Button>
        </div>
      </Window>
    )
  }
  return (
    <Window title="Add an app" open close={close}>
      <p>
        {asksKey
          ? `${found?.host ?? 'It'} wants a key. You find it in that app’s own settings, often under “API” or “Developers”.`
          : 'Its address for assistants. It often starts with “mcp”, and its help page has it.'}
      </p>
      <form className="fields" onSubmit={look} noValidate>
        <Field
          name="Address"
          value={address}
          change={(typed) => {
            setAddress(typed)
            setWrong('')
          }}
          wrong={asksKey ? undefined : wrong}
          placeholder="mcp.example.com"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          readOnly={asksKey}
        />
        {asksKey && (
          <Field
            name="Key"
            type="password"
            value={key}
            change={(typed) => {
              setKey(typed)
              setWrong('')
            }}
            wrong={wrong}
            autoComplete="off"
          />
        )}
        <div className="end">
          <Button type="submit" busy={busy} disabled={!address.trim() || (asksKey && !key.trim())}>
            {asksKey ? 'Go on' : 'See what it can do'}
          </Button>
          {asksKey && (
            <Button
              look="plain"
              onClick={() => {
                setAsksKey(false)
                setFound(undefined)
                setKey('')
              }}
            >
              Another address
            </Button>
          )}
          <CloseIt says="Not now" />
        </div>
      </form>
    </Window>
  )
}
const MOST_SHOWN = 6
/** "create_note" is "Create note". */
export const plain = (name: string) => {
  const words = name
    .replaceAll(/[_-]+/g, ' ')
    .replaceAll(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase()
}

/** What waited for this app, or the app itself: where they want to be when it's connected. */
export const nextAfter = (jobs: Job[], app: App) => {
  const waits = waitsFor(jobs, app.app)
  return waits ? `/home/${waits.id}` : `/apps/${app.id}`
}

/** They signed in in their browser, and pressed "Open Kakite" there. */
export function useConnectedBack() {
  const engine = useEngine(),
    tell = useNote(),
    { go } = useWhere(),
    { jobs } = useThings()
  const look = useEffectEvent(async () => {
    const brought = await device().connects?.take()
    if (!brought) return
    try {
      const {
        apps: [app],
      } = await toApps(engine, { do: 'came', brought })
      if (app) {
        tell({ words: `${app.name} is connected` })
        go(nextAfter(jobs, app))
      }
    } catch (error) {
      tell({ words: asFault(error).says })
    }
  })
  useEffect(() => {
    void look()
    return device().connects?.hear(() => void look())
  }, [])
}
