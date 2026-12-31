'use client'
// The app sent them here to sign in, because Google and Apple only do that in a real browser. One press takes them back, signed in.
import { asFault } from '@kakite/core/faults'
import { COMES_BACK, LOCK, PASS } from '@kakite/core/hand-over'
import { ask } from '@kakite/ui/ask'
import { Data } from '@kakite/ui/data/provider'
import { EnterAround, useEnter } from '@kakite/ui/frame/enter'
import { NoteAround, useNote } from '@kakite/ui/frame/note'
import { askAgain, useMe } from '@kakite/ui/me'
import { Button } from '@kakite/ui/parts/button'
import { Loading } from '@kakite/ui/parts/empty'
import { Face } from '@kakite/ui/parts/face'
import { useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import { Out, Signer } from '../out.tsx'

/** `lock` is from the app that sent them. Without it nobody asked for this. */
export const Open = ({ lock }: { lock: string | undefined }) => (
  <Data>
    <NoteAround>
      <EnterAround>
        <Out beside={<Signer />}>
          <Page lock={lock} />
        </Out>
      </EnterAround>
    </NoteAround>
  </Data>
)

function Page({ lock }: { lock: string | undefined }) {
  const { data: me, isPending } = useMe(),
    enter = useEnter(),
    note = useNote(),
    client = useQueryClient()
  const [is, setIs] = useState<'here' | 'busy' | 'gone'>('here')
  if (!lock)
    return (
      <>
        <h1>Start in Kakite.</h1>
        <p className="fine">Open it on your computer, and press Sign in there. It brings you back here.</p>
      </>
    )
  if (isPending) return <Loading />
  const person = me?.person
  if (!person || person.guest)
    return (
      <>
        <h1>Sign in, and I take you back to Kakite.</h1>
        <Button big onClick={enter}>
          Sign in
        </Button>
      </>
    )
  const { id, name, email } = person
  const open = async () => {
    setIs('busy')
    try {
      const { pass } = await ask<{ pass: string }>('/api/auth/app/pass', { method: 'POST', body: { lock, person: id } })
      location.href = `${COMES_BACK}?${PASS}=${pass}&${LOCK}=${lock}`
      setIs('gone')
    } catch (error) {
      setIs('here')
      note({ words: asFault(error).says })
      await askAgain(client).catch(() => {})
    }
  }
  return (
    <>
      <h1>{is === 'gone' ? 'Now look at Kakite.' : 'Open Kakite as you?'}</h1>
      <div className="who">
        <Face name={name || email} />
        <span>
          <b>{name || email}</b>
          {name && <small>{email}</small>}
        </span>
      </div>
      <Button big busy={is === 'busy'} onClick={open}>
        {is === 'gone' ? 'Open it again' : 'Open Kakite'}
      </Button>
      <p className="fine">
        {is === 'gone' ? (
          'You can close this page.'
        ) : (
          <>
            Not you?{' '}
            <Link className="link" href="/you/account">
              Sign out here first
            </Link>
            .
          </>
        )}
      </p>
    </>
  )
}
