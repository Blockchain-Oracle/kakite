// Which sounds they want to know about, and teaching it theirs. All of it stays on this device.
import { asFault, type Fault } from '@kakite/core/faults'
import { isPhone } from '@kakite/core/hearing/ear'
import { openHomeEar, type HomeEar } from '@kakite/core/hearing/home-ear'
import { isIt, newLesson, type LessonNow, type SoundLook, type Usual } from '@kakite/core/hearing/known-sounds'
import { LESSON, LEVEL } from '@kakite/core/hearing/numbers'
import { ENGLISH } from '@kakite/core/languages'
import { MOST_NAME } from '@kakite/core/kept/thing'
import { Check, Plus } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import {
  dropSound,
  mayAsk,
  newSound,
  setCalled,
  setSound,
  setTalk,
  takesTheEar,
  turnName,
  type HomeSound,
} from '../data/home-sounds.ts'
import { device } from '../engine/device.ts'
import { WhyNot } from '../frame/hears.tsx'
import { Button } from '../parts/button.tsx'
import { Field } from '../parts/field.tsx'
import { SwitchSetting } from '../parts/switch.tsx'
import { CloseIt, Window } from '../parts/window.tsx'
import { useHomeNow, useHomeSounds, useNameless } from '../use/home-sounds.ts'
import { useMe, useWays } from '../use/me.ts'
import { useNote } from '../use/note.ts'
import { useEngine } from '../use/provider.tsx'

const USUAL: Record<Usual, { name: string; yours: string; make: string }> = {
  knock: { name: 'A knock at the door', yours: 'your door', make: 'Knock on it, the way people do.' },
  bell: { name: 'The doorbell', yours: 'your bell', make: 'Ring it.' },
  baby: { name: 'A baby crying', yours: 'your baby', make: '' },
}
const nameOf = (one: HomeSound) => (one.usual ? USUAL[one.usual].name : one.name)
const whyOf = ({ usual, prints, later }: HomeSound) => {
  if (!usual) return 'You taught me this one'
  if (usual === 'baby') return undefined
  if (prints.length) return `I know ${USUAL[usual].yours}`
  return later.length
    ? `I’m getting to know ${USUAL[usual].yours}`
    : `Teach me ${USUAL[usual].yours}, and I hear it much better`
}

/** Asked once, in the middle of a press. Then a sound is seen when Kakite is behind something else. */
const mayTell = () => {
  if (device().app === 'web' && typeof Notification !== 'undefined' && Notification.permission === 'default')
    void Notification.requestPermission().catch(() => {})
}

export function HomeSounds() {
  const { isLoading, usual, own, called, isCalled, isTalk, isAny } = useHomeSounds(),
    { is } = useHomeNow(),
    tell = useNote(),
    hasName = Boolean(device().home?.name),
    { data: me } = useMe(),
    nameless = useNameless(),
    { languages } = useWays()
  /** Which one is taught, or `new`. It stays while its window closes. */
  const [open, setOpen] = useState(false),
    [which, setWhich] = useState<HomeSound | 'new'>('new'),
    [times, setTimes] = useState(0)
  if (isLoading) return null
  const teach = (one: HomeSound | 'new') => {
    setWhich(one)
    setTimes(times + 1)
    setOpen(true)
  }
  const turn = (on: boolean, change: () => Promise<unknown>) => {
    if (!on) return void change()
    mayTell()
    void change()
      .then(mayAsk)
      .then((why) => {
        if (why) tell({ words: why.says })
      })
  }
  const turnTheirName = (on: boolean) => {
    if (!on) return void setCalled({ isCalled: false })
    void turnName({ called: theirName }, languages[0] ?? ENGLISH).then((why) => {
      if (!why) turn(true, async () => {})
    })
  }
  const theirName = called || (me?.person?.name.trim().split(/\s+/)[0] ?? '')
  return (
    <section className="home-sounds">
      <h2 className="part">Sounds I tell you about</h2>
      <p className="tip">
        I listen on this device. No sound leaves it, and I keep none. Put it near the door. This isn’t for a smoke
        alarm, or anything that keeps you safe.
      </p>
      {isAny && (is === 'on' || is === 'starts' || is === 'waits') && (
        <p className="listens" role="status" data-on={is === 'on' ? '' : undefined}>
          <i aria-hidden />
          {is === 'on' ? 'I’m listening' : is === 'starts' ? 'One moment' : 'Not while you talk with somebody'}
        </p>
      )}
      {isAny && (is === 'wrong' || is === 'asleep' || is === 'battery') && (
        <div className="at-door words-wait">
          <WhyNot />
        </div>
      )}
      {[...usual, ...own].map((one) => {
        const why = whyOf(one)
        return (
          <div key={one.id} className="sound">
            <SwitchSetting
              name={nameOf(one)}
              {...(why && { why })}
              on={one.isOn}
              change={(on) => turn(on, () => setSound(one.id, { isOn: on }))}
            />
            {one.usual !== 'baby' && (
              <Button look="plain" onClick={() => teach(one)}>
                {one.usual && !one.prints.length ? 'Teach me' : 'Change'}
              </Button>
            )}
          </div>
        )
      })}
      <SwitchSetting
        name="Somebody talks to me"
        why="At your desk, or anywhere you sit alone. A radio or a film counts too"
        on={isTalk}
        change={(on) => turn(on, () => setTalk(on))}
      />
      {hasName && (
        <>
          <SwitchSetting
            name="Your name"
            why="When somebody says it, I show you what they said. This Mac writes it down itself"
            on={isCalled}
            change={turnTheirName}
          />
          {nameless && (
            <p className="tip" role="status">
              {nameless.says}
            </p>
          )}
          {isCalled && <Called key={called} now={called} />}
        </>
      )}
      <p className="gap foot">
        <Button look="plain" onClick={() => teach('new')}>
          <Plus size={19} aria-hidden />
          Teach me a sound
        </Button>
      </p>
      {!hasName && (
        <p className="tip">
          In a browser I don’t listen for your name, because it would send everything it hears to its maker. In the app
          for the Mac I do.
        </p>
      )}
      <Window title={which === 'new' ? 'Teach me a sound' : nameOf(which)} open={open} close={() => setOpen(false)}>
        {open && <Teach key={times} which={which} close={() => setOpen(false)} />}
      </Window>
    </section>
  )
}

function Called({ now }: { now: string }) {
  const [names, setNames] = useState(now),
    keep = () => {
      if (names.trim() !== now) void setCalled({ called: names.trim() })
    }
  return (
    <form
      className="fields called"
      onSubmit={(sent: FormEvent) => {
        sent.preventDefault()
        keep()
      }}
    >
      <Field
        name="What do people call you?"
        value={names}
        change={setNames}
        placeholder="Kemi, Mum"
        maxLength={MOST_NAME}
        autoComplete="off"
        onBlur={keep}
      />
    </form>
  )
}

/** They name it first. Then it happens three times. Then it can be tried. */
function Teach({ which, close }: { which: HomeSound | 'new'; close: () => void }) {
  const isNew = which === 'new',
    [name, setName] = useState(''),
    [stands, setStands] = useState<'name' | 'about' | 'lesson'>(isNew ? 'name' : 'about'),
    tell = useNote(),
    [tries, setTries] = useState(0)
  if (stands === 'lesson')
    return <Lesson key={tries} which={which} name={name.trim()} close={close} again={() => setTries(tries + 1)} />
  if (isNew) {
    return (
      <form
        className="fields"
        onSubmit={(sent: FormEvent) => {
          sent.preventDefault()
          if (name.trim()) setStands('lesson')
        }}
      >
        <Field
          name="What is it?"
          value={name}
          change={setName}
          hint="It can be anything that sounds the same each time: a kettle, a washing machine, a dog, a phone."
          placeholder="The kettle"
          maxLength={MOST_NAME}
          autoComplete="off"
        />
        <div className="end">
          <Button type="submit" disabled={!name.trim()}>
            Go on
          </Button>
          <CloseIt says="Not now" />
        </div>
      </form>
    )
  }
  const { usual, prints, later, not } = which,
    knows = prints.length + later.length + not.length > 0
  const forgets = () => {
    void setSound(which.id, { prints: [], later: [], not: [] })
    tell({ words: 'I forgot it', undo: () => void setSound(which.id, { prints, later, not }) })
    close()
  }
  const goes = () => {
    void dropSound(which.id)
    tell({ words: `“${which.name}” is gone`, undo: () => void setSoundBack(which) })
    close()
  }
  return (
    <>
      <p>{usual ? `${USUAL[usual].make} I need to hear it three times.` : 'I need to hear it three times.'}</p>
      <div className="end">
        <Button onClick={() => setStands('lesson')}>{knows ? 'Teach me again' : 'I’m ready'}</Button>
        {usual ? (
          knows && (
            <Button look="plain" onClick={forgets}>
              Forget it
            </Button>
          )
        ) : (
          <Button look="bad" onClick={goes}>
            Delete
          </Button>
        )}
        <CloseIt says="Not now" />
      </div>
    </>
  )
}
const setSoundBack = async ({ name, isOn, later, not, prints }: HomeSound) => {
  const id = await newSound(name, prints)
  await setSound(id, { isOn, later, not })
}

const SAYS: Record<LessonNow['is'], string> = {
  waits: 'Make the sound now',
  hears: 'I hear it',
  heard: 'Good. Once more',
  talking: 'That was somebody talking. Once more',
  unlike: 'That one sounded different. Once more',
  done: 'I know it now',
}
/** How long "I heard it" stands there when they try it. */
const HEARD_MS = 2_500

function Lesson({
  which,
  name,
  close,
  again,
}: {
  which: HomeSound | 'new'
  name: string
  close: () => void
  again: () => void
}) {
  const engine = useEngine(),
    usual = which === 'new' ? undefined : which.usual,
    id = which === 'new' ? undefined : which.id
  const [now, setNow] = useState<LessonNow>({ count: 0, is: 'waits', prints: [] }),
    [fault, setFault] = useState<Fault>(),
    [isReady, setIsReady] = useState(false),
    [isNothing, setIsNothing] = useState(false),
    [isHeard, setIsHeard] = useState(false),
    bar = useRef<HTMLSpanElement>(null)
  const knows = useRef<Float32Array[]>([]),
    before = useRef<SoundLook>(undefined)
  /** Somebody else could sit here now, so nothing of this is kept, and nothing is heard. */
  const leaves = useEffectEvent(close),
    backInFront = useEffectEvent(() => {
      if (now.is === 'done') close()
      else again()
    })
  const save = useEffectEvent((prints: Float32Array[]) => {
    mayTell()
    void (id ? setSound(id, { prints, later: [], isOn: true }) : newSound(name, prints))
  })
  useEffect(() => {
    let ear: HomeEar | undefined,
      isOver = false,
      beganAt = 0,
      calm: ReturnType<typeof setTimeout> | undefined
    const gives = takesTheEar(false),
      lesson = newLesson(usual),
      nothing = setInterval(() => {
        if (
          beganAt &&
          lesson.now.count === 0 &&
          lesson.now.is === 'waits' &&
          performance.now() - beganAt > LESSON.nothingMs
        )
          setIsNothing(true)
      }, 1_000)
    const looks = (look: SoundLook) => {
      if (isOver) return
      bar.current?.style.setProperty(
        '--loud',
        String(Math.min(1, Math.max(0, (look.decibels - LEVEL.from) / (LEVEL.to - LEVEL.from)))),
      )
      beganAt ||= look.at
      // The press that began it is a sound too.
      if (look.at - beganAt < LESSON.deafMs) return
      if (lesson.now.is === 'done') {
        const is = isIt({ usual, prints: knows.current, later: [], not: [] }, look, before.current)
        before.current = look
        if (is !== undefined) {
          setIsHeard(true)
          clearTimeout(calm)
          calm = setTimeout(() => setIsHeard(false), HEARD_MS)
        }
        return
      }
      const to = lesson.hear(look)
      setNow((was) => (was.is === to.is && was.count === to.count ? was : to))
      if (to.is !== 'waits') setIsNothing(false)
      if (to.is === 'done') {
        knows.current = to.prints
        save(to.prints)
      }
    }
    void openHomeEar({ looks, hears: setIsReady, gone: setFault }, true).then(
      (its) => {
        if (isOver) its.close()
        else ear = its
      },
      (error: unknown) => {
        if (!isOver) setFault(asFault(error))
      },
    )
    const shut = () => {
      if (isOver) return
      isOver = true
      clearInterval(nothing)
      clearTimeout(calm)
      ear?.close()
      gives()
    }
    const gone = engine.me.whenLeft(() => {
      shut()
      leaves()
    })
    // A phone hears nothing of a page that's behind another one. In front again, it begins anew.
    const behind = () => {
      if (!isPhone()) return
      if (document.hidden) shut()
      else backInFront()
    }
    document.addEventListener('visibilitychange', behind)
    return () => {
      shut()
      gone()
      document.removeEventListener('visibilitychange', behind)
    }
  }, [engine, usual])
  if (fault)
    return (
      <>
        <p>
          {fault.code === 'mic-off'
            ? 'The microphone is off for me. Press the sign beside the address, at the top, and switch it on.'
            : fault.says}
        </p>
        <div className="end">
          <Button onClick={again}>Try again</Button>
          <CloseIt says="Not now" />
        </div>
      </>
    )
  const isDone = now.is === 'done'
  return (
    <div className="lesson">
      <ol aria-label={`${now.count} of ${LESSON.times}`}>
        {Array.from({ length: LESSON.times }, (_, i) => (
          <li key={i} data-is={i < now.count ? 'heard' : i === now.count && now.is === 'hears' ? 'hears' : undefined}>
            {i < now.count ? <Check size={26} strokeWidth={3} aria-hidden /> : i + 1}
          </li>
        ))}
      </ol>
      <p className="lesson-says" role="status">
        {!isReady && !isDone
          ? 'One moment'
          : isDone && isHeard
            ? 'That’s it. I heard it'
            : isDone
              ? 'I know it now. Try it once more, if you like'
              : isNothing
                ? 'I heard nothing yet. Bring me nearer, or make it louder'
                : SAYS[now.is]}
      </p>
      <span className="lesson-loud" ref={bar} aria-hidden style={{ '--loud': 0 } as CSSProperties} />
      <div className="end">
        <Button look={isDone ? 'main' : 'plain'} onClick={close}>
          {isDone ? 'Done' : 'Stop'}
        </Button>
      </div>
    </div>
  )
}
