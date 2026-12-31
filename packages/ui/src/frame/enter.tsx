// Coming in. It shows what you made first, because that's what you're signing in for.
import { Dialog } from '@base-ui/react/dialog'
import { useQueryClient } from '@tanstack/react-query'
import { shownOf } from '@kakite/core/files'
import { GUEST_STAYS_DAYS } from '@kakite/core/limits'
import { inWords } from '@kakite/core/me'
import { Globe } from 'lucide-react'
import { createContext, use, useEffect, useEffectEvent, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { asFault, Fault } from '@kakite/core/faults'
import {
  askAgain,
  deleteEverything,
  forgetHere,
  ME,
  sendCode,
  signInWith,
  signInWithCode,
  signInWithPass,
  useMe,
} from '../data/me.ts'
import { useFilms } from '../data/films.ts'
import { lookAgain, useThings } from '../data/things.ts'
import { device } from '../data/this-device.ts'
import { Button } from '../parts/button.tsx'
import { useComeBack } from '../parts/focus.ts'
import { NUMBERS, Six } from '../parts/six.tsx'
import { AnyLine } from '../parts/thing.tsx'
import { Apple, Google } from '../parts/logos.tsx'
import { useNote } from './note.tsx'

export const EnterContext = createContext<() => void>(() => {})
export const useEnter = () => use(EnterContext)

export function EnterAround({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const close = () => {
    setOpen(false)
    void device().throughBrowser?.stop()
  }
  const page = useRef<HTMLDivElement>(null)
  // Nothing in here is chosen when it opens: you may still be pressing Enter from what you just made.
  const comeBack = useComeBack(() => page.current)
  useBroughtBack(close)
  return (
    <EnterContext value={() => setOpen(true)}>
      {children}
      <Dialog.Root open={open} onOpenChange={(is) => (is ? setOpen(true) : close())}>
        <Dialog.Portal>
          <Dialog.Popup className="enter" ref={page} {...comeBack}>
            <Enter close={close} />
            <Dialog.Close className="skip">Skip</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </EnterContext>
  )
}

/** They signed in in their browser, and pressed "Open Kakite" there. It can also be what opened the app. */
function useBroughtBack(done: () => void) {
  const client = useQueryClient(),
    note = useNote()
  const look = useEffectEvent(async () => {
    const pass = await device().throughBrowser?.take()
    if (!pass) return
    try {
      if (pass === 'too-late') throw new Fault('pass-too-old')
      await signInWithPass(pass)
      const { person } = await askAgain(client)
      await lookAgain(client)
      // By name: if it's not them, somebody sent them that link.
      note({ words: `You’re signed in as ${person?.name || person?.email}` })
      done()
    } catch (error) {
      note({ words: asFault(error).says })
    }
  })
  useEffect(() => {
    void look()
    return device().throughBrowser?.hear(() => void look())
  }, [])
}

function Enter({ close }: { close: () => void }) {
  const [email, setEmail] = useState('')
  const [step, setStep] = useState<'ways' | 'code'>('ways')
  if (step === 'code') return <Code email={email} back={() => setStep('ways')} done={close} />
  return <Ways email={email} setEmail={setEmail} sent={() => setStep('code')} close={close} />
}

/** Runs one thing at a time, and keeps what went wrong as words. */
function useWork() {
  const [busy, setBusy] = useState('')
  const [wrong, setWrong] = useState('')
  const run = async (name: string, work: () => Promise<unknown>) => {
    setBusy(name)
    setWrong('')
    try {
      await work()
      return true
    } catch (error) {
      setWrong(asFault(error).says)
      return false
    } finally {
      setBusy('')
    }
  }
  return { busy, wrong, run }
}

const SHOWN = 3

function Ways({
  email,
  setEmail,
  sent,
  close,
}: {
  email: string
  setEmail: (email: string) => void
  sent: () => void
  close: () => void
}) {
  const client = useQueryClient()
  const { data: me } = useMe()
  // Google and Apple only sign people in on a page in a real browser, so an app sends them there.
  const ways = device().app === 'web' ? me?.ways : undefined,
    there = device().throughBrowser
  const [isThere, setIsThere] = useState(false)
  // All of it comes along, and a saved address may be somebody else's. So the newest of each kind is shown first.
  const { things: theirs, apps, files, jobs, cards } = useThings(),
    films = useFilms(),
    all = theirs.filter(({ words, kind }) => words || kind !== 'phrase'),
    nth = (i: number) => all.slice(0, i).filter(({ kind }) => kind === all[i]!.kind).length
  const things = all
    .map((thing, i) => ({ thing, nth: nth(i) }))
    .toSorted((a, b) => a.nth - b.nth)
    .map(({ thing }) => thing)
  // An app they connected, or a film that can't be read yet, comes along as well, also when there's nothing else.
  const more = inWords({
    kinds: Object.fromEntries(
      [...Map.groupBy(things.slice(SHOWN), ({ kind }) => kind)].map(([kind, some]) => [kind, some.length]),
    ),
    files: shownOf(files).length,
    apps: apps.length,
    jobs: jobs.length + films.length + cards.filter(({ group, stands }) => !group && stands !== 'sent').length,
  })
  const { busy, wrong, run } = useWork()
  const [pending, confirmRemoval] = useState<{ guest?: string | undefined }>()
  const sure = pending && pending.guest === me?.person?.id
  const made = (!me?.person || me.person.guest) && (things.length > 0 || more !== '')
  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (await run('code', () => sendCode(email))) sent()
  }
  const notMine = () =>
    run('not-mine', async () => {
      if (!pending) return
      const current = (await askAgain(client)).person
      if (current?.id !== pending.guest || (current && !current.guest)) throw new Fault('somebody-else')
      if (current) await deleteEverything(client, current.id, true)
      else await forgetHere(client)
      close()
    })

  return (
    <div className={made ? 'two' : 'two alone'}>
      <section>
        <Dialog.Title render={(props) => <h1 {...props}>{props.children}</h1>}>
          {made ? 'These are yours. Take them with you.' : 'Sign in'}
        </Dialog.Title>
        {made && (
          <div className="list">
            {things.slice(0, SHOWN).map((thing) => (
              <AnyLine key={thing.id} thing={thing} />
            ))}
            {more && <p className="soft">{things.length ? `And ${more}.` : more}</p>}
          </div>
        )}
        {made && !sure && (
          <p className="soft">
            Or they stay here for {GUEST_STAYS_DAYS} days.{' '}
            <button type="button" className="link" onClick={() => confirmRemoval({ guest: me?.person?.id })}>
              These aren’t mine
            </button>
          </p>
        )}
        {made && sure && (
          <>
            <p className="soft">I’ll take them off this device, for good.</p>
            <p className="gap">
              <Button look="bad" busy={busy === 'not-mine'} disabled={Boolean(busy)} onClick={notMine}>
                Take them off
              </Button>
              <Button look="plain" disabled={Boolean(busy)} onClick={() => confirmRemoval(undefined)}>
                Leave them
              </Button>
            </p>
          </>
        )}
      </section>
      <section className="ways">
        {there && (
          <button
            type="button"
            className="way"
            disabled={Boolean(busy)}
            onClick={() =>
              run('there', async () => {
                await there.open()
                setIsThere(true)
              })
            }
          >
            <Globe size={22} aria-hidden />
            {isThere ? 'Open your browser again' : 'Continue in your browser'}
          </button>
        )}
        {isThere && <p className="soft">Press “Open Kakite” there, and I’m here again.</p>}
        {ways?.google && (
          <button
            type="button"
            className="way"
            disabled={Boolean(busy)}
            onClick={() => run('google', () => signInWith('google'))}
          >
            <Google />
            Continue with Google
          </button>
        )}
        {ways?.apple && (
          <button
            type="button"
            className="way"
            disabled={Boolean(busy)}
            onClick={() => run('apple', () => signInWith('apple'))}
          >
            <Apple />
            Continue with Apple
          </button>
        )}
        <form className="ways" onSubmit={send}>
          <label className="field">
            {ways?.google || ways?.apple || there ? 'Or a code by email' : 'Your email'}
            <input
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(typed) => setEmail(typed.target.value)}
            />
          </label>
          <Button type="submit" busy={busy === 'code'} disabled={Boolean(busy)}>
            Send me a code
          </Button>
        </form>
        <p className="says bad" role="alert">
          {wrong}
        </p>
      </section>
    </div>
  )
}

function Code({ email, back, done }: { email: string; back: () => void; done: () => void }) {
  const client = useQueryClient()
  const note = useNote()
  const [code, setCode] = useState('')
  const [again, setAgain] = useState(false)
  const { busy, wrong, run } = useWork()

  const type = async (now: string) => {
    setCode(now)
    if (now.length < NUMBERS || busy) return
    if (
      !(await run('in', async () => {
        await signInWithCode(email, now)
        await client.cancelQueries({ queryKey: ME })
        if ((await askAgain(client)).person?.guest !== false) throw new Fault('not-signed-in')
        await lookAgain(client)
      }))
    )
      return setCode('')
    note({ words: 'You’re signed in' })
    done()
  }

  return (
    <div className="code">
      <Dialog.Title render={(props) => <h1 {...props}>{props.children}</h1>}>
        Six numbers are on their way.
      </Dialog.Title>
      <p>To {email}</p>
      <Six code={code} set={(now) => void type(now)} waits={busy === 'in'} />
      <p className={wrong ? 'says bad' : 'soft'} role="alert">
        {wrong ||
          (busy === 'in' ? 'Looking…' : again ? 'Sent again. Only the newest one works.' : 'You can paste them.')}
      </p>
      <div className="gap">
        <Button
          look="plain"
          busy={busy === 'again'}
          disabled={Boolean(busy)}
          onClick={async () => setAgain(await run('again', () => sendCode(email)))}
        >
          Send it again
        </Button>
        <Button look="plain" disabled={Boolean(busy)} onClick={back}>
          Another way in
        </Button>
      </div>
    </div>
  )
}
