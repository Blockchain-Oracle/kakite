import { Download, Laptop, Smartphone, Trash2 } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { asFault } from '@kakite/core/faults'
import { ask } from '../data/ask.ts'
import { askAgain, deleteEverything, onlyHere, signOut, useMe } from '../data/me.ts'
import { useEnter } from '../frame/enter.tsx'
import { useNote } from '../frame/note.tsx'
import { Own } from '../frame/signer.tsx'
import { useWhere } from '../frame/where.tsx'
import { Button } from '../parts/button.tsx'
import { deviceName } from '../parts/device-name.ts'
import { Empty, Loading } from '../parts/empty.tsx'
import { Face } from '../parts/face.tsx'
import { Task } from '../parts/window.tsx'
import { agoOf } from '../parts/when.ts'
import { AnotherAccount } from './another-account.tsx'

const DEVICES = ['devices']
const COPY = '/api/me/copy'
const TYPE_THIS = 'delete'
const GOES = ['Everything you kept', 'My keys to your apps', 'Your account, on every device']

type Device = { id: string; what: string; lastSeen: string; here: boolean }

export function Account() {
  const { data: me, isPending } = useMe()
  const enter = useEnter()
  if (isPending) return <Loading />
  if (!me?.person)
    return (
      <Empty title="You’re not signed in.">
        <p className="gap foot">
          <Button onClick={enter}>Sign in</Button>
        </p>
      </Empty>
    )
  const { name, email, guest } = me.person
  return (
    <>
      <div className="who">
        {guest ? (
          <span className="mark">
            <Laptop size={21} aria-hidden />
          </span>
        ) : (
          <Face name={name || email} />
        )}
        <span>
          <b>{guest ? 'You’re not signed in' : name || email}</b>
          <small>{guest ? 'Only on this device' : name ? email : 'Signed in with a code'}</small>
        </span>
      </div>
      {guest ? (
        <p className="gap foot">
          <Button onClick={enter}>Sign in</Button>
        </p>
      ) : (
        <Devices person={me.person.id} />
      )}
      {!guest && <AnotherAccount person={me.person.id} email={email} />}
      <Yours person={me.person.id} guest={guest} />
    </>
  )
}

function Devices({ person }: { person: string }) {
  const client = useQueryClient()
  const note = useNote()
  const { data: devices = [], error } = useQuery({
    queryKey: [...DEVICES, person],
    queryFn: () => ask<Device[]>('/api/me/devices'),
  })
  const out = async (device?: string) => {
    try {
      await ask('/api/me/devices', { method: 'DELETE', as: person, body: { ...(device && { device }) } })
      await client.invalidateQueries({ queryKey: DEVICES })
      note({ words: 'Signed out there' })
    } catch (wrong) {
      note({ words: asFault(wrong).says })
    }
  }
  return (
    <>
      <h2 className="part">Where you’re signed in</h2>
      {error && !devices.length && (
        <p className="soft">
          <Own>{asFault(error).says}</Own>
        </p>
      )}
      <div className="list">
        {devices.map(({ id, what, lastSeen, here }) => {
          const { name, kind } = deviceName(what),
            Icon = kind === 'phone' ? Smartphone : Laptop
          return (
            <div className="item" key={id}>
              <span className="mark">
                <Icon size={21} aria-hidden />
              </span>
              <span>
                <b>{name}</b>
                <small>{here ? 'This one, now' : agoOf(lastSeen)}</small>
              </span>
              {!here && (
                <Button look="plain" onClick={() => out(id)} aria-label={`Sign out of ${name}`}>
                  Sign out
                </Button>
              )}
            </div>
          )
        })}
      </div>
      {devices.length > 2 && (
        <p className="gap">
          <Button look="plain" onClick={() => out()}>
            Sign out of the others
          </Button>
        </p>
      )}
    </>
  )
}

function Yours({ person, guest }: { person: string; guest: boolean }) {
  const client = useQueryClient()
  const note = useNote()
  const { go } = useWhere()
  /** So many things would be gone for good. */
  const [left, setLeft] = useState(0)
  const [task, setTask] = useState<'out' | 'delete'>()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const close = () => {
    setTask(undefined)
    setTyped('')
  }
  const run = async (work: () => Promise<unknown>, says: string) => {
    setBusy(true)
    try {
      await work()
      close()
      go('/home')
      note({ words: says })
    } catch (error) {
      note({ words: asFault(error).says })
      void askAgain(client).catch(() => {})
    } finally {
      setBusy(false)
    }
  }
  const out = () => run(() => signOut(client), 'You’re signed out')
  const wantsOut = async () => {
    const many = await onlyHere(client)
    setLeft(many)
    if (many) setTask('out')
    else await out()
  }
  const erase = () => run(() => deleteEverything(client, person), 'It’s all deleted')

  return (
    <>
      <p className="gap foot">
        <a className="btn plain" href={COPY} download="kakite.zip">
          <Download size={19} aria-hidden />
          Get a copy of everything
        </a>
        {!guest && (
          <Button look="plain" busy={busy && !task} onClick={() => void wantsOut()}>
            Sign out
          </Button>
        )}
      </p>
      <p className="gap" style={{ paddingTop: 8 }}>
        <Button look="bad" onClick={() => setTask('delete')}>
          Delete everything
        </Button>
      </p>

      <Task title="Sign out now?" open={task === 'out'} close={close}>
        <p>
          {left === 1 ? 'One thing is' : `${left} things are`} only on this device so far. Signing out deletes{' '}
          {left === 1 ? 'it' : 'them'}.
        </p>
        <div className="end">
          <Button busy={busy} onClick={out}>
            Sign out and delete
          </Button>
          <Button look="plain" onClick={close}>
            Stay signed in
          </Button>
        </div>
      </Task>
      <Task title="Delete everything?" open={task === 'delete'} close={close}>
        <ul className="goes">
          {GOES.map((what) => (
            <li key={what}>
              <Trash2 size={20} aria-hidden />
              {what}
            </li>
          ))}
        </ul>
        <p>
          What I sent and made in your apps stays there. Sign-Speak may keep the video it read. I can’t bring any of
          this back.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (typed.trim().toLowerCase() === TYPE_THIS) void erase()
          }}
        >
          <label className="field" style={{ paddingTop: 16 }}>
            Type “{TYPE_THIS}”
            <input
              autoComplete="off"
              autoCapitalize="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          </label>
          <div className="end">
            <Button type="submit" busy={busy} disabled={typed.trim().toLowerCase() !== TYPE_THIS}>
              Delete everything
            </Button>
            <Button look="plain" onClick={close}>
              Keep it all
            </Button>
          </div>
        </form>
      </Task>
    </>
  )
}
