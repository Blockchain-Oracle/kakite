// Coming in. It shows what you made first, because that's what you're signing in for.
import { useQueryClient } from '@tanstack/react-query'
import { GUEST_STAYS_DAYS } from '@kakite/core/limits'
import { Dialog } from 'radix-ui'
import { createContext, use, useState, type FormEvent, type ReactNode } from 'react'
import { asFault } from '@kakite/core/faults'
import { askAgain, forgetHere, sendCode, signInWith, signInWithCode, signOut, useMe } from '../data/me.ts'
import { lookAgain, useThings } from '../data/things.ts'
import { Button } from '../parts/button.tsx'
import { typeHere, useComeBack } from '../parts/focus.ts'
import { ThingLine } from '../parts/thing.tsx'
import { Apple, Google } from '../parts/logos.tsx'
import { useNote } from './note.tsx'
import { useShape } from './shape.tsx'

const EnterContext = createContext<() => void>(() => {})
export const useEnter = () => use(EnterContext)

export function EnterAround({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const { onOpenAutoFocus, onCloseAutoFocus } = useComeBack()
  return (
    <EnterContext value={() => setOpen(true)}>
      {children}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          {/* Nothing in here is chosen when it opens: you may still be pressing Enter from what you just made. */}
          <Dialog.Content className="enter" aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus} onOpenAutoFocus={(event) => { onOpenAutoFocus(event); event.preventDefault(); if (event.target instanceof HTMLElement) event.target.focus() }}>
            <Enter close={close} />
            <Dialog.Close className="skip">Skip</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </EnterContext>
  )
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
    try { await work(); return true } catch (error) { setWrong(asFault(error).says); return false } finally { setBusy('') }
  }
  return { busy, wrong, run }
}

const SHOWN = 3

function Ways({ email, setEmail, sent, close }: { email: string; setEmail: (email: string) => void; sent: () => void; close: () => void }) {
  const client = useQueryClient()
  const { data: me } = useMe()
  const { things } = useThings()
  const { busy, wrong, run } = useWork()
  const [sure, setSure] = useState(false)
  const made = things.length > 0
  const send = async (event: FormEvent) => { event.preventDefault(); if (await run('code', () => sendCode(email))) sent() }
  const notMine = () => run('not-mine', async () => { await (me?.person ? signOut(client) : forgetHere(client)); close() })

  return (
    <div className={made ? 'two' : 'two alone'}>
      <section>
        <Dialog.Title asChild><h1>{made ? 'These are yours. Take them with you.' : 'Sign in, and it’s all there.'}</h1></Dialog.Title>
        {made && <div className="list">{things.slice(0, SHOWN).map((thing) => <ThingLine key={thing.id} thing={thing} still />)}</div>}
        {made && !sure && <p className="soft">To make more, sign in. If you don’t, they stay here for {GUEST_STAYS_DAYS} days. <button type="button" className="link" onClick={() => setSure(true)}>These aren’t mine</button></p>}
        {made && sure && (
          <>
            <p className="soft">I’ll take them off this device, for good.</p>
            <p className="gap"><Button look="bad" busy={busy === 'not-mine'} disabled={Boolean(busy)} onClick={notMine}>Take them off</Button><Button look="plain" disabled={Boolean(busy)} onClick={() => setSure(false)}>Leave them</Button></p>
          </>
        )}
        {!made && <p className="soft">The same things on your computer, the web and your phone.</p>}
      </section>
      <section className="ways">
        {me?.ways.google && <button type="button" className="way" disabled={Boolean(busy)} onClick={() => run('google', () => signInWith('google'))}><Google />Continue with Google</button>}
        {me?.ways.apple && <button type="button" className="way" disabled={Boolean(busy)} onClick={() => run('apple', () => signInWith('apple'))}><Apple />Continue with Apple</button>}
        <form className="ways" onSubmit={send}>
          <label className="field">{me?.ways.google || me?.ways.apple ? 'Or a code by email' : 'Your email'}
            <input type="email" name="email" autoComplete="email" placeholder="you@example.com" required value={email} onChange={(typed) => setEmail(typed.target.value)} />
          </label>
          <Button type="submit" busy={busy === 'code'} disabled={Boolean(busy)}>Send me a code</Button>
        </form>
        <p className="says bad" role="alert">{wrong}</p>
      </section>
    </div>
  )
}

const NUMBERS = 6

function Code({ email, back, done }: { email: string; back: () => void; done: () => void }) {
  const client = useQueryClient()
  const note = useNote()
  const { say } = useShape()
  const [code, setCode] = useState('')
  const [again, setAgain] = useState(false)
  const { busy, wrong, run } = useWork()

  const type = async (typed: string) => {
    const now = typed.replace(/\D/g, '').slice(0, NUMBERS)
    setCode(now)
    if (now.length < NUMBERS || busy) return
    if (!(await run('in', async () => { await signInWithCode(email, now); await askAgain(client); await lookAgain(client) }))) return setCode('')
    say(null)
    note({ words: 'You’re signed in' })
    done()
  }

  return (
    <div className="code">
      <Dialog.Title asChild><h1>Six numbers are on their way.</h1></Dialog.Title>
      <p>To {email}</p>
      <div className="boxes">
        {Array.from({ length: NUMBERS }, (_, i) => <span key={i} aria-hidden className={i === Math.min(code.length, NUMBERS - 1) ? 'next' : undefined}>{code[i]}</span>)}
        {/* One real field under six drawn boxes: pasting, the phone's own "code from Mail" and screen readers all just work. */}
        <input aria-label="The six numbers" inputMode="numeric" autoComplete="one-time-code" maxLength={NUMBERS * 2} value={code} readOnly={busy === 'in'} ref={typeHere} onChange={(typed) => type(typed.target.value)} />
      </div>
      <p className={wrong ? 'says bad' : 'soft'} role="alert">{wrong || (busy === 'in' ? 'Looking…' : again ? 'Sent again. Only the newest one works.' : 'You can paste them.')}</p>
      <div className="gap">
        <Button look="plain" busy={busy === 'again'} disabled={Boolean(busy)} onClick={async () => setAgain(await run('again', () => sendCode(email)))}>Send it again</Button>
        <Button look="plain" disabled={Boolean(busy)} onClick={back}>Another way in</Button>
      </div>
    </div>
  )
}
