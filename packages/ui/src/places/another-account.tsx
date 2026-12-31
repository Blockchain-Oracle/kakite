// Two accounts by mistake. They get a code at the other address, see what's in that account, and put the two together.
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { asFault } from '@kakite/core/faults'
import { inWords, type InOther } from '@kakite/core/me'
import { askAgain, inOther, joinOther, sendCode } from '../data/me.ts'
import { lookAgain } from '../data/things.ts'
import { useNote } from '../frame/note.tsx'
import { Button } from '../parts/button.tsx'
import { Field } from '../parts/field.tsx'
import { NUMBERS, Six } from '../parts/six.tsx'
import { CloseIt, Window } from '../parts/window.tsx'

export function AnotherAccount({ person, email: mine }: { person: string; email: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <p className="gap" style={{ paddingTop: 8 }}>
        <Button look="plain" onClick={() => setOpen(true)}>
          I have another account
        </Button>
      </p>
      <Window title="Your other account" open={open} close={() => setOpen(false)}>
        <Steps person={person} mine={mine} close={() => setOpen(false)} />
      </Window>
    </>
  )
}

function Steps({ person, mine, close }: { person: string; mine: string; close: () => void }) {
  const client = useQueryClient(),
    note = useNote()
  const [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [has, setHas] = useState<InOther>()
  const [step, setStep] = useState<'who' | 'code' | 'look'>('who')
  const [busy, setBusy] = useState(''),
    [wrong, setWrong] = useState('')
  const run = async (name: string, work: () => Promise<void>) => {
    setBusy(name)
    setWrong('')
    try {
      await work()
    } catch (error) {
      const fault = asFault(error)
      setWrong(fault.says)
      if (fault.code !== 'no-internet') setCode('')
      if (step === 'look' && fault.code !== 'no-internet') setStep('code')
    } finally {
      setBusy('')
    }
  }
  const send = () =>
    run('send', async () => {
      await sendCode(email.trim())
      setCode('')
      setStep('code')
    })
  const type = (now: string) => {
    setCode(now)
    if (now.length === NUMBERS && !busy)
      void run('look', async () => {
        setHas(await inOther(person, email.trim(), now))
        setStep('look')
      })
  }
  const join = () =>
    run('join', async () => {
      await joinOther(person, email.trim(), code)
      close()
      note({ words: 'They’re one account now' })
      // It's done. When this page can't show it yet, it does with the next look.
      await askAgain(client)
        .then(() => lookAgain(client))
        .catch(() => {})
    })
  const says = (
      <p className="says bad" role="alert">
        {wrong}
      </p>
    ),
    its = has && inWords(has)

  if (step === 'who') {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void send()
        }}
      >
        <Field
          name="Its email"
          type="email"
          autoComplete="off"
          placeholder="you@example.com"
          required
          value={email}
          change={setEmail}
        />
        {says}
        <div className="end">
          <Button type="submit" busy={busy === 'send'}>
            Send me a code
          </Button>
          <CloseIt says="Not now" />
        </div>
      </form>
    )
  }
  if (step === 'code') {
    return (
      <div className="code">
        <p>Six numbers are on their way to {email.trim()}.</p>
        <Six code={code} set={type} waits={busy === 'look'} />
        {says}
        <div className="end">
          <Button look="plain" busy={busy === 'send'} disabled={Boolean(busy)} onClick={() => void send()}>
            Send it again
          </Button>
          <Button
            look="plain"
            disabled={Boolean(busy)}
            onClick={() => {
              setWrong('')
              setStep('who')
            }}
          >
            Another address
          </Button>
          <CloseIt says="Not now" />
        </div>
      </div>
    )
  }
  return (
    <>
      <p>
        {its ? `It has ${its}.` : 'There’s nothing in it yet.'} Then it’s all in this one, and both addresses open it:{' '}
        {mine} and {email.trim()}.
      </p>
      {has?.endsLink && <p>Both have a link to a talk open. Only the newer one stays, and the older one ends.</p>}
      {says}
      <div className="end">
        <Button busy={busy === 'join'} onClick={() => void join()}>
          Put them together
        </Button>
        <Button look="plain" disabled={Boolean(busy)} onClick={close}>
          Leave them
        </Button>
      </div>
    </>
  )
}
