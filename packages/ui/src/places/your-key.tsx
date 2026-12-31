// The keys that start Kakite in any app, and whether it may write there. Only where there's an app that can hear a key.
import type { KeyNow, NamedKey } from '@kakite/core/device'
import { useEffect, useEffectEvent, useState } from 'react'
import { device } from '../data/this-device.ts'
import { useNote } from '../frame/note.tsx'
import { Button } from '../parts/button.tsx'
import { Loading } from '../parts/empty.tsx'
import { Keys } from '../parts/keys.tsx'
import { Setting, SwitchSetting } from '../parts/settings.tsx'

const SHIFT = '⇧'
/** The same keys with Shift. That's where the Mac writes it, too: just before the last one. */
const withShift = (says: string[]) => [...says.slice(0, -1), SHIFT, ...says.slice(-1)]

export function YourKey() {
  const { key, types } = device()
  const [now, setNow] = useState<KeyNow>()
  useEffect(() => {
    void key?.now().then(setNow)
    return key?.hear(setNow)
  }, [key])
  if (!key || !now) return <Loading />
  return (
    <>
      <Choose now={now} />
      {!now.says.includes(SHIFT) && (
        <Setting name="Type my last one again">
          <Keys says={withShift(now.says)} />
        </Setting>
      )}
      {types && <Types {...types} />}
    </>
  )
}

function Choose({ now }: { now: KeyNow }) {
  const key = device().key!,
    note = useNote()
  const [is, setIs] = useState<'pressing' | 'picking'>(),
    [free, setFree] = useState<NamedKey[]>([]),
    [taken, setTaken] = useState<string[]>()
  const take = (next: NamedKey) => {
    void key.set(next)
    setIs(undefined)
    note({ words: 'These are your keys now', undo: () => void key.set(now) })
  }
  const press = () => {
    setTaken(undefined)
    setIs('pressing')
  }
  const pick = () => {
    void key.free().then(setFree)
    setIs('picking')
  }

  const pressed = useEffectEvent((next: NamedKey & { isTaken: boolean }) => {
    if (next.isTaken) setTaken(next.says)
    else take(next)
  })
  useEffect(() => {
    if (is === 'pressing') return key.learn((next) => pressed(next))
  }, [is, key])
  useEffect(() => {
    if (!is) return
    const stop = (one: KeyboardEvent) => {
      if (one.key === 'Escape') setIs(undefined)
    }
    document.addEventListener('keydown', stop)
    return () => document.removeEventListener('keydown', stop)
  }, [is])

  if (is === 'pressing')
    return (
      <div className="your-key">
        <Keys big says={taken ?? ['?', '?']} />
        <p role="status">{taken ? 'These are taken. Try others.' : 'Press the two you want.'}</p>
        <div className="gap">
          <Button look="plain" onClick={() => setIs(undefined)}>
            Leave it as it was
          </Button>
        </div>
      </div>
    )
  if (is === 'picking')
    return (
      <div className="your-key">
        <p>These are free.</p>
        <ul className="free">
          {free.map((one) => (
            <li key={one.says.join()}>
              <button type="button" onClick={() => take(one)}>
                <Keys says={one.says} />
                <span className="btn plain">Use these</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="gap">
          <Button look="plain" onClick={press}>
            Press my own
          </Button>
        </div>
      </div>
    )
  return (
    <div className="your-key">
      <Keys big says={now.says} />
      {now.also ? <p role="status">{now.also} opens with these too.</p> : <p>Press them anywhere, and sign.</p>}
      <div className="gap">
        {now.also ? (
          <>
            <Button onClick={pick}>Find me free ones</Button>
            <Button look="plain" onClick={() => void key.keep()}>
              Keep them
            </Button>
          </>
        ) : (
          <Button look="plain" onClick={press}>
            Choose other keys
          </Button>
        )}
      </div>
    </div>
  )
}

/** Off is fine too: then the words are copied. */
function Types({ now, set, hear }: NonNullable<ReturnType<typeof device>['types']>) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    void now().then(setOn)
    return hear(setOn)
  }, [now, hear])
  return (
    <SwitchSetting
      name="Put my words in the box"
      why={on ? 'Never in a password.' : 'Off, I copy them and you paste them.'}
      on={on}
      change={(to) => {
        setOn(to)
        void set(to)
      }}
    />
  )
}
