// You sign, and Kakite watches: the camera, what it says meanwhile, and everything that can get in the way.
// It hands over your words, and knows nothing about what's done with them.
import { cameraAllowed, camerasHere, inLocalPractice } from '@kakite/core/signing/camera'
import { cutOut, type Clip } from '@kakite/core/signing/film'
import { getHandFinder } from '@kakite/core/signing/hands'
import { MISSES_BEFORE_TYPING, SIGNER, TAKE_BACK_MS } from '@kakite/core/signing/numbers'
import { CAMERA_SAYS, USED_UP_SAYS } from '@kakite/core/signing/own'
import { newTurn, type Said, type Turn, type TurnNow } from '@kakite/core/signing/turn'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { Keyboard, X } from 'lucide-react'
import {
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { dropFilm, keepSigned, readKept, useFilms, type KeptFilm } from '../data/films.ts'
import { carefulReading } from '../data/letter-reviews.ts'
import { personNow, waysNow, whenLeft, whileHere } from '../data/me.ts'
import { device } from '../data/this-device.ts'
import {
  cameraNow,
  isUsedUp,
  lineServer,
  lookAtLeft,
  readFilm,
  setCamera,
  signedWith,
  useCamera,
  useLeft,
} from '../data/signing.ts'
import { useAudience } from '../data/audience.ts'
import { notYet, useNote } from './note.tsx'
import { Reply } from '../parts/reply.tsx'
import { Movement } from '../parts/movement.tsx'
import { useCameraSize } from './camera-size.ts'
import { AppIdeas } from './app-ideas.tsx'
import { Trace } from '../parts/trace.tsx'
import { whenAgain } from '../parts/when.ts'
import { AllOfIt } from './all-of-it.tsx'
import { KeptUnread } from './kept-films.tsx'
import { Own, OwnSays, SignsContext } from './signer.tsx'

export type Signed = {
  interval?: Pick<Said, 'from' | 'to'>
  /** The original utterance, before the writer expands a shortcut. */
  words: string
  clips: () => Promise<Clip[]>
  /**
   * Has the film read once more, by the careful one. That sends the whole film again, takes about half a minute and costs the same time again.
   * So it only happens when they ask for it, or before something goes out to somebody. Never by itself.
   */
  lookAgain: () => Promise<string>
  /** The film once more too, by the quick one. For a signed yes, which is only a second long. */
  makeSure: () => Promise<string>
}
type Destination = (words: string, signed: Signed) => boolean | Promise<boolean>
type Desk = {
  inOrder?: boolean
  pin: () => Destination | { ready: Promise<boolean>; deliver: Destination }
  hands?: () => ((words?: string) => void) | undefined
  busy?: (active: boolean) => void
  signing?: (active: boolean) => void
  discard?: () => boolean
  fold?: number
  small?: boolean
  expand?: boolean
}
type Props = {
  desk?: Desk | undefined
  /** What to say while watching, when it isn't "Watching you sign". */
  says?: ReactNode
  appIdeas?: boolean
  preview?: (ready: boolean) => void
  resizable?: boolean
  got: (words: string, signed: Signed) => void
  close: () => void
  type: () => void
  /** It stayed on after the last thing. When nobody signs, it goes without a word. */
  stays?: boolean
  /** It only waits for hands while somebody signs to them, and can't be seen. So it can't complain either. */
  isQuiet?: boolean
  /** Kakite says something back to this one. So the line is kept a moment, and the signer can use it. */
  isAnswered?: boolean
  /** Their hands came up for the first time. */
  began?: () => void
}

export function Signing(props: Props) {
  const { yes } = useCamera()
  const left = useLeft()
  const [turns, setTurns] = useState(0)
  // It's big the first time, so it starts on its way while they're still reading or saying yes.
  useEffect(() => {
    void getHandFinder()
  }, [])
  if (inLocalPractice())
    return (
      <Reply
        done={props.close}
        more={
          <button type="button" className="dark white" onClick={props.type}>
            Type instead
          </button>
        }
      >
        The camera is off for local practice.
      </Reply>
    )
  if (!yes) return <FirstTime {...props} />
  if (isUsedUp(left)) return <UsedUp until={left?.until} type={props.type} close={props.close} />
  return <Watching key={turns} {...props} again={() => setTurns(turns + 1)} />
}

/** Before there's a camera, Escape goes back too. */
function useEscape(back: () => void) {
  const pressed = useEffectEvent((press: KeyboardEvent) => {
    if (press.key !== 'Escape' || press.defaultPrevented) return
    press.preventDefault()
    back()
  })
  useEffect(() => {
    const keys = (press: KeyboardEvent) => pressed(press)
    document.addEventListener('keydown', keys)
    return () => document.removeEventListener('keydown', keys)
  }, [])
}

const SEE_YOU = 'I need your camera to see you sign.',
  [WHO_READS, WHICH_SIGNS] = CAMERA_SAYS
export function FirstTime({ type, close }: Pick<Props, 'type' | 'close'>) {
  const [all, setAll] = useState(false)
  // What it opened closes first, by itself.
  useEscape(() => {
    if (!all) close()
  })
  return (
    <Reply
      done={close}
      more={
        <>
          <p className="fine">
            {WHO_READS}{' '}
            <button type="button" className="link" onClick={() => setAll(true)}>
              All of it
            </button>
          </p>
          <p className="fine">{WHICH_SIGNS}</p>
          <div className="gap">
            <button type="button" className="dark white" onClick={() => setCamera({ yes: true })}>
              Use my camera
            </button>
            <button type="button" className="dark" onClick={type}>
              I’d rather type
            </button>
          </div>
          <AllOfIt open={all} close={() => setAll(false)} />
        </>
      }
    >
      <OwnSays words={[SEE_YOU, ...CAMERA_SAYS].join('\n')} />
      {SEE_YOU}
    </Reply>
  )
}

export function UsedUp({ until, type, close }: { until: string | undefined; type: () => void; close: () => void }) {
  useEscape(close)
  return (
    <Reply
      done={close}
      more={
        <>
          <p className="fine">Typing still does everything.</p>
          <div className="gap">
            <button type="button" className="dark white" onClick={type}>
              Type
            </button>
          </div>
        </>
      }
    >
      {until ? `No more signing until ${whenAgain(until)}.` : 'No more signing for now.'}
      <OwnSays words={USED_UP_SAYS} />
    </Reply>
  )
}

/** The turn belongs to this part of the screen. When it goes, the camera goes off, and what was signed is kept. */
function useTurn(stays: boolean, isAnswered: boolean, desk: Desk | undefined) {
  const client = useQueryClient()
  const [stillHere] = useState(whileHere)
  const { isSigning: isWatching } = use(SignsContext)
  const tell = useNote()
  const [pending, setPending] = useState(0)
  const [finished, setFinished] = useState(0)
  const [{ turn, connect, isApproved, stopSign }] = useState(() => {
    let mounted: Desk | undefined, destination: Destination | undefined, approved: Promise<boolean> | undefined
    let finish: ((words?: string) => void) | undefined
    let cleared = true
    // Keep the order in which hands came down, even if a later transcript
    // resolves first. Capture the destination before waiting, never after.
    let previous = Promise.resolve()
    const attach = (target: Desk | undefined) => {
      mounted = target
    }
    const { id, hand } = cameraNow()
    const receive = async (
      said: Said,
      deliver?: Destination,
      allowed?: Promise<boolean>,
      settle?: (words?: string) => void,
    ) => {
      let accepted: string | undefined
      try {
        if (allowed && !(await allowed)) return
        const words = await said.words
        if (!stillHere() || desk?.discard?.()) return
        if (words === '') {
          if (mounted) tell({ words: 'I couldn’t read that. Sign it again, or type it.' })
          return
        }
        if (
          words &&
          mounted &&
          (await deliver?.(words, {
            ...signedOf(client, words, { films: async () => [await said.film()] }),
            interval: { from: said.from, to: said.to },
          }))
        ) {
          accepted = words
          return
        }
        // A replaced draft, navigation or closing cannot redirect delayed
        // words to another field. Preserve them for the original owner.
        const parts = words ? [words] : await said.rest()
        if (!stillHere()) return
        await keepSigned(client, parts, personNow(client)?.id)
        if (mounted) tell({ words: 'Your signing is on Home.' })
      } catch (error) {
        if (mounted) tell(notYet(error))
      } finally {
        settle?.(accepted)
        void lookAtLeft(client)
      }
    }
    const each = (said: Said, cancelled: boolean) => {
      const deliver = destination,
        allowed = approved,
        settle = finish
      destination = approved = finish = undefined
      if (!mounted) {
        settle?.()
        return
      }
      if (cancelled) {
        settle?.()
        tell({ words: 'Stopped', undo: () => void receive(said, undefined, allowed) })
        return
      }
      setFinished((n) => n + 1)
      setPending((n) => n + 1)
      const arrive = () =>
        receive(said, deliver, allowed, settle).finally(() => {
          if (mounted) setPending((n) => n - 1)
        })
      // An approval has its own hold and must be able to stop a send now.
      if (mounted.inOrder && !settle) previous = previous.then(arrive, arrive)
      else void arrive()
    }
    const session = newTurn({
      server: lineServer(client),
      signer: waysNow(client).signer,
      camera: id,
      hand,
      waits: true,
      atDesk: !stays,
      isWatching,
      staysFor: () => (isAnswered && waysNow(client).answers !== 'words' ? SIGNER.restsMs : 0),
      ...(desk && {
        starting: () => {
          finish?.()
          finish = mounted?.hands?.()
          const pinned = mounted?.pin()
          cleared = typeof pinned === 'function'
          if (typeof pinned === 'function') {
            destination = pinned
            approved = undefined
            return
          }
          destination = pinned?.deliver
          approved = pinned?.ready ?? Promise.resolve(false)
          const awaiting = approved
          void awaiting.then((ok) => {
            if (approved === awaiting) cleared = ok
          })
          return approved
        },
        each,
      }),
    })
    return {
      turn: session,
      connect: attach,
      isApproved: () => cleared,
      stopSign: () => {
        finish?.()
        finish = undefined
      },
    }
  })
  useLayoutEffect(() => {
    connect(desk)
    return () => connect(undefined)
  }, [desk, connect])
  useLayoutEffect(() => stopSign, [stopSign])
  const given = useRef(false)
  const leave = useEffectEvent(() => {
    if (!stillHere() || desk?.discard?.() || !isApproved()) turn.discard()
    else if (given.current || !turn.signed || turn.now.phase === 'stopped') turn.close()
    else void finishAway(client, turn, stillHere).catch(() => {})
  })
  useEffect(() => {
    // A mount immediately abandoned by React never asks for the camera.
    let current = true
    queueMicrotask(() => {
      if (current) turn.begin()
    })
    return () => {
      current = false
      leave()
      void lookAtLeft(client)
    }
  }, [client, turn])
  return {
    turn,
    pending,
    finished,
    stillHere,
    given: () => {
      given.current = true
    },
  }
}

/** They went somewhere else before their words came. The words then wait on Home, and are never put into something else. */
async function finishAway(client: QueryClient, turn: Turn, stillHere: () => boolean) {
  turn.done()
  if (turn.now.phase === 'reading')
    await new Promise<void>((settled) => {
      const stop = turn.listen(() => {
        if (turn.now.phase !== 'reading') {
          stop()
          settled()
        }
      })
    })
  const { phase, words } = turn.now
  try {
    const parts = phase === 'read' ? [words] : phase === 'film' ? await turn.rest() : undefined
    if (parts && stillHere()) await keepSigned(client, parts, personNow(client)?.id)
  } finally {
    turn.close()
  }
}

const signedOf = (client: QueryClient, words: string, turn: Pick<Turn, 'films'>): Signed => {
  const stillHere = whileHere()
  let prepared: Promise<Clip[]> | undefined
  // Each model has its own request id. Re-opening the same reading uses
  // the same cut and id, even for a sentence inside a continuous session.
  const clips = () => (prepared ??= turn.films().then((parts) => Promise.all(parts.map(cutOut))))
  const read = async (careful: boolean) => {
    const abort = new AbortController(),
      stop = whenLeft(() => abort.abort())
    try {
      const parts = await clips()
      if (!stillHere()) return ''
      const readings = await Promise.all(
        parts.map(async (clip) =>
          careful
            ? (await carefulReading(client, clip, abort.signal)).words
            : readFilm(client, { ...clip, id: crypto.randomUUID() }, { careful, gone: abort.signal }),
        ),
      )
      return stillHere() ? readings.join(' ').trim() : ''
    } finally {
      stop()
      if (stillHere()) void lookAtLeft(client)
    }
  }
  return { words, clips, lookAgain: () => read(true), makeSure: () => read(false) }
}

function Watching({
  desk,
  appIdeas,
  preview,
  resizable,
  says = 'Watching you sign',
  got,
  close,
  type,
  again,
  stays = false,
  isQuiet = false,
  isAnswered = false,
  began,
}: Props & { again: () => void }) {
  const client = useQueryClient()
  const { turn, given, pending, finished, stillHere } = useTurn(stays, isAnswered, desk)
  const now = useSyncExternalStore(turn.listen, () => turn.now)
  const { phase } = now

  const give = (words: string) => {
    signedWith(turn.leads)
    got(words, signedOf(client, words, turn))
  }
  const read = useEffectEvent((words: string) => {
    if (stillHere()) {
      given()
      give(words)
    }
  })
  // An unplug or exhausted allowance can finish a session mid-sign.
  // Only the hands-up callback has a valid destination. On shutdown the
  // ordinary unmount path recovers these words or the film on Home.
  const recover = Boolean(desk && (phase === 'read' || phase === 'film'))
  useEffect(() => {
    if (!recover && phase === 'read') read(turn.now.words)
  }, [phase, recover, turn])
  // Where it stopped, it can go on. After that it's over.
  useEffect(() => {
    if (phase !== 'stopped') return
    const over = setTimeout(close, TAKE_BACK_MS)
    return () => clearTimeout(over)
  }, [phase, close])

  const [hasBegun, setHasBegun] = useState(false),
    begins = useEffectEvent(() => began?.())
  if (now.signing && !hasBegun) setHasBegun(true)
  useEffect(() => {
    if (hasBegun) begins()
  }, [hasBegun])

  const busy = desk?.busy,
    continuous = Boolean(desk)
  const capturing = phase !== 'watching' || turn.signed || pending > 0
  useLayoutEffect(() => {
    busy?.(capturing)
  }, [busy, capturing])
  useLayoutEffect(() => () => busy?.(false), [busy])
  const isIdle = recover || ((stays || desk) && phase === 'nothing') || (isQuiet && phase === 'failed')
  const leave = useEffectEvent(close)
  useEffect(() => {
    if (isIdle) leave()
  }, [isIdle])

  const stop = useEffectEvent(() => {
    if (turn.signed && phase !== 'stopped') turn.stop()
    else close()
  })
  useEffect(() => {
    const keys = (press: KeyboardEvent) => {
      if (press.defaultPrevented || press.isComposing) return
      if (continuous && turn.now.phase === 'watching') {
        if (press.key === 'Escape' && turn.signed) {
          press.preventDefault()
          turn.cancelSentence()
        }
        return
      }
      if (press.key === 'Escape') {
        press.preventDefault()
        stop()
      }
      if (press.key === 'Enter' && !(press.target instanceof HTMLButtonElement)) turn.done()
    }
    document.addEventListener('keydown', keys)
    return () => document.removeEventListener('keydown', keys)
  }, [continuous, turn])

  const canResize = Boolean(
    resizable &&
    !isQuiet &&
    phase === 'watching' &&
    now.picture &&
    !now.blind &&
    !now.lastMinute &&
    (!now.help || now.help === 'no-hands'),
  )
  const size = useCameraSize(canResize, desk?.small)
  const { signing, fold } = desk ?? {}
  const active = turn.signed
  useLayoutEffect(() => {
    signing?.(active)
  }, [signing, active])
  useLayoutEffect(() => () => signing?.(false), [signing])
  const { shrink } = size
  const previous = useRef(fold)
  useLayoutEffect(() => {
    if (fold !== previous.current) shrink()
    previous.current = fold
  }, [fold, shrink])
  const { expand } = size,
    bigger = desk?.expand
  useLayoutEffect(() => {
    if (bigger) expand()
  }, [bigger, expand])
  const { pin } = size
  useLayoutEffect(() => {
    if (now.signing) pin()
  }, [now.signing, pin])
  useLayoutEffect(() => {
    if (finished) {
      signedWith(turn.leads)
      shrink()
    }
  }, [finished, shrink, turn])
  const { sharing, quiet } = useAudience()
  const idleInApps = Boolean(!quiet && appIdeas && !hasBegun && !now.signing && canResize)
  useEffect(() => {
    if (!idleInApps || !preview) return
    preview(true)
    return () => preview(false)
  }, [idleInApps, preview])
  if (isIdle) return null
  if (phase === 'failed') return <NoCamera now={now} again={again} type={type} close={close} />
  if (phase === 'nothing') return <Nothing again={again} type={type} close={close} />
  if (phase === 'stopped') return <Stopped now={now} goOn={turn.begin} />
  if (phase === 'film')
    return (
      <FromFilm
        turn={turn}
        stillHere={stillHere}
        busy={now.busy}
        given={given}
        got={give}
        close={close}
        type={type}
        again={again}
      />
    )
  const reading = phase === 'reading' || phase === 'read',
    isWaiting = stays && !hasBegun && (!now.help || now.help === 'no-hands')
  const suggest = idleInApps && !now.weak && !now.instead
  const controls = (
    <>
      {!reading && (
        <button type="button" className="over type" aria-label="Type instead" onClick={type}>
          <Keyboard size={21} aria-hidden />
        </button>
      )}
      <button type="button" className="over stop" aria-label="Stop" onClick={desk ? close : stop}>
        <X size={21} aria-hidden />
      </button>
    </>
  )
  const status = (idea?: ReactNode) => {
    // Five seconds with hands resting is expected while reading an example.
    // Darkness, two people and other camera warnings always take precedence.
    const waiting = isWaiting || Boolean(idea) || Boolean(desk && !turn.signed && now.help === 'no-hands')
    return (
      <>
        <div className={reading ? 'watch reading' : 'watch'}>
          {reading && <Trace moves={turn.moves} />}
          <div role="status">
            <Says
              now={waiting && now.help ? { ...now, help: undefined } : now}
              usual={pending && !turn.signed ? 'Reading your signs' : (idea ?? says)}
            />
          </div>
        </div>
        {now.blind && !reading && (
          <div className="gap under">
            <button type="button" className="dark white" onClick={turn.done}>
              I’m done
            </button>
          </div>
        )}
        {now.help === 'two' && !reading && (
          <p className="orelse">
            <button type="button" onClick={() => turn.pick('left')}>
              The left one
            </button>{' '}
            or{' '}
            <button type="button" onClick={() => turn.pick('right')}>
              the right one
            </button>
          </p>
        )}
        {!now.blind && !waiting && (now.help === 'no-hands' || now.help === 'dark') && !reading && (
          <p className="orelse">
            {now.help === 'dark' ? 'Turn on a light' : 'Move back a little'}, or{' '}
            <button type="button" onClick={type}>
              type
            </button>
          </p>
        )}
      </>
    )
  }
  if (sharing && now.picture)
    return (
      <div className="preview-hidden">
        <Movement turn={turn} />
        {controls}
        <span className="sr" role="status">
          {reading ? 'Reading your signs' : 'Camera on. Preview hidden while sharing.'}
        </span>
        {(now.blind || now.lastMinute || now.help === 'two' || now.help === 'dark') && status()}
      </div>
    )
  return (
    <div
      ref={size.panel}
      className="watch-panel"
      data-portrait={
        now.picture instanceof HTMLCanvasElement && now.picture.height > now.picture.width ? '' : undefined
      }
      data-warning={(now.help && now.help !== 'no-hands') || now.weak || now.instead ? '' : undefined}
      data-started={hasBegun || now.signing ? '' : undefined}
      data-size={canResize ? (size.small ? 'small' : 'big') : undefined}
      onPointerEnter={size.enter}
      onPointerLeave={size.leave}
    >
      <div
        className="you-here"
        data-now={reading ? 'reading' : isWaiting ? 'waiting' : 'watching'}
        data-empty={now.picture ? undefined : ''}
      >
        {now.picture && <Shown key={now.picture.tagName} picture={now.picture} />}
        {canResize && (
          <>
            <span className="watch-me">You</span>
            <Movement turn={turn} />
            {desk && (
              <span className="sr" id="move-desk-camera">
                On a wide screen, drag along the top or use the arrow keys. Home centers the camera.
              </span>
            )}
            <button
              type="button"
              className="fold-camera"
              aria-expanded={!size.small}
              aria-describedby={desk ? 'move-desk-camera' : undefined}
              aria-label={size.small ? 'Expand camera' : 'Shrink camera'}
              onClick={size.toggle}
            />
            {controls}
          </>
        )}
      </div>
      {!canResize && controls}
      {suggest ? <AppIdeas paused={size.small}>{status}</AppIdeas> : status()}
    </div>
  )
}

export function Says({
  now: { phase, words: draft, help, blind, lastMinute, weak, instead },
  usual,
}: {
  now: TurnNow
  usual: ReactNode
}) {
  const { sharing } = useAudience(),
    words = sharing ? '' : draft
  if (phase === 'opening') return <Opening />
  if (phase === 'reading' || phase === 'read')
    return <p className={words ? 'say got' : 'say'}>{words || 'Reading your signs'}</p>
  if (blind) return <p className="say">Sign, and tell me when you’re done</p>
  if (help === 'two') return <p className="say">Two people. Which one are you?</p>
  if (help === 'dark') return <p className="say">It’s too dark to see your hands</p>
  if (help === 'no-hands') return <p className="say">I can’t see your hands</p>
  if (lastMinute) return <p className="say">One more minute</p>
  return (
    <p className={words ? 'say got' : 'say'}>
      {words || usual}
      {instead && !words && <small>Your phone isn’t there. This is another camera.</small>}
      {weak && <small>Slow internet</small>}
    </p>
  )
}

/** The browser asks the first time, and its question is easy to miss. */
function Opening() {
  const [asks, setAsks] = useState(false)
  useEffect(() => {
    void cameraAllowed().then((state) => setAsks(state === 'prompt'))
  }, [])
  return <p className="say">{asks ? 'Press Allow.' : 'Opening your camera'}</p>
}

/** The very picture that's sent, turned round like a mirror. */
export function Shown({ picture }: { picture: HTMLElement }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.replaceChildren(picture)
  }, [picture])
  return <div className="mirror" ref={box} aria-hidden />
}

function Stopped({ now, goOn }: { now: TurnNow; goOn: () => void }) {
  const { sharing } = useAudience()
  return (
    <Reply
      small={sharing ? undefined : now.words || undefined}
      more={
        <>
          {now.fault && <p className="fine">{now.fault.says}</p>}
          <div className="gap">
            <button type="button" className="dark white" onClick={goOn}>
              I wasn’t done
            </button>
          </div>
          <i className="runs-out" style={{ animationDuration: `${TAKE_BACK_MS}ms` }} aria-hidden />
        </>
      }
    >
      Stopped
    </Reply>
  )
}

function Nothing({ again, type, close }: { again: () => void; type: () => void; close: () => void }) {
  const [misses, setMisses] = useMisses()
  const enough = misses + 1 >= MISSES_BEFORE_TYPING
  const more = (
    <button
      key="again"
      type="button"
      className={enough ? 'dark' : 'dark white'}
      onClick={() => {
        setMisses(misses + 1)
        again()
      }}
    >
      Again
    </button>
  )
  const typing = (
    <button
      key="type"
      type="button"
      className={enough ? 'dark white' : 'dark'}
      onClick={() => {
        setMisses(0)
        type()
      }}
    >
      Type
    </button>
  )
  return (
    <Reply done={close} more={<div className="gap">{enough ? [typing, more] : [more, typing]}</div>}>
      <Own>I didn’t see any signing</Own>
    </Reply>
  )
}
/** Counted over all the turns on this page, because a second miss is often a new turn. */
let missed = 0
const useMisses = (): [number, (to: number) => void] => {
  const [now, set] = useState(missed)
  return [
    now,
    (to) => {
      missed = to
      set(to)
    },
  ]
}

/** The next camera in the list, for when another app has this one, or it's gone. */
function useOtherCamera() {
  const [others, setOthers] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    void camerasHere().then((all) => {
      const at = all.findIndex(({ id }) => id === cameraNow().id)
      setOthers(
        all.length > 1 ? [...all.slice(at + 1), ...all.slice(0, at)].filter(({ id }) => id !== cameraNow().id) : [],
      )
    })
  }, [])
  return others[0]
}

export function NoCamera({
  now: { fault },
  again,
  type,
  close,
}: {
  now: TurnNow
  again: () => void
  type: () => void
  close: () => void
}) {
  const [shown, setShown] = useState(false),
    { openCameraSwitch: openSwitch } = device()
  const other = useOtherCamera()
  const typing = (
    <button type="button" className="dark" onClick={type}>
      Type
    </button>
  )
  const { code, says } = fault ?? { code: 'broke' as const, says: '' }
  const retry = useEffectEvent(again)
  // They switched it on meanwhile: it carries on by itself.
  useEffect(() => {
    if (code !== 'camera-off') return
    let state: PermissionStatus | undefined
    const changed = () => {
      if (state?.state === 'granted') retry()
    }
    navigator.permissions?.query({ name: 'camera' as PermissionName }).then(
      (found) => {
        state = found
        found.addEventListener('change', changed)
      },
      () => {},
    )
    return () => state?.removeEventListener('change', changed)
  }, [code])
  if (code === 'your-day-used' || code === 'hours-used') return <UsedUp until={undefined} type={type} close={close} />
  if (code === 'cant-film')
    return (
      <Reply
        done={close}
        more={
          <div className="gap">
            <button type="button" className="dark white" onClick={type}>
              Type
            </button>
          </div>
        }
      >
        <Own>{says}</Own>
      </Reply>
    )
  return (
    <Reply
      done={close}
      more={
        <>
          {shown && (
            <p className="fine">
              {openSwitch
                ? 'Switch Kakite on in that list.'
                : 'Press the sign beside the address, at the top, and switch the camera on.'}
            </p>
          )}
          <div className="gap">
            {code === 'camera-off' && !shown ? (
              <button
                type="button"
                className="dark white"
                onClick={() => {
                  setShown(true)
                  openSwitch?.()
                }}
              >
                Show me the switch
              </button>
            ) : (
              <button type="button" className="dark white" onClick={again}>
                Try again
              </button>
            )}
            {code !== 'camera-off' && other && (
              <button
                type="button"
                className="dark"
                onClick={() => {
                  setCamera({ id: other.id })
                  again()
                }}
              >
                Another camera
              </button>
            )}
            {typing}
          </div>
        </>
      }
    >
      <Own>{says}</Own>
    </Reply>
  )
}

/** This device couldn't film it, or has no room left for it. */
const NOT_KEPT: KeptFilm = { id: 'none', at: '', why: 'film-unreadable', stuck: true }

/** The line didn't bring all of it. It's on this device by now, and it's read from there. You can wait, or go on with something else. */
function FromFilm({
  turn,
  stillHere,
  busy,
  given,
  got,
  close,
  type,
  again,
}: {
  turn: Turn
  stillHere: () => boolean
  busy: boolean
  given: () => void
  got: (words: string) => void
  close: () => void
  type: () => void
  again: () => void
}) {
  const client = useQueryClient()
  const [id, setId] = useState<string>()
  const { sharing } = useAudience()
  const films = useFilms(),
    film = id === NOT_KEPT.id ? NOT_KEPT : films.find((one) => one.id === id)
  const keeping = useRef(false)
  const accept = useEffectEvent(given)
  useEffect(() => {
    if (keeping.current || !stillHere()) return
    keeping.current = true
    accept()
    void turn
      .rest()
      .then((parts) => (stillHere() ? keepSigned(client, parts, personNow(client)?.id) : NOT_KEPT.id))
      .catch(() => NOT_KEPT.id)
      .then((mine) => {
        if (!stillHere()) return
        setId(mine)
        // Read this film first, even if an older one is waiting for the internet.
        if (mine !== NOT_KEPT.id) void readKept(client, mine).catch(() => {})
      })
  }, [client, turn, stillHere])

  const words = film?.words
  const tell = useNote()
  const taken = useRef(false)
  // Once the empty film leaves the queue the retry still belongs on screen.
  const [empty, setEmpty] = useState(false)
  if (words === '' && !empty) setEmpty(true)
  const take = useEffectEvent((read: string) => {
    // Keep the camera turn's owner through recovery. Waiting for storage
    // before handing over the words could outlive this screen or this account.
    if (!id || taken.current || !stillHere()) return
    taken.current = true
    if (read) got(read)
    void dropFilm(client, id).catch((error) => {
      if (stillHere()) tell(notYet(error))
    })
  })
  useEffect(() => {
    if (words !== undefined) take(words)
  }, [words])
  if (empty) return <Nothing again={again} type={type} close={close} />
  if (film?.why) return <KeptUnread film={film} signAgain={again} type={type} />
  return (
    <>
      <div className="watch reading">
        <Trace moves={turn.moves} />
        <div role="status">
          <p className="say">{(!sharing && turn.now.words) || 'Reading your signs'}</p>
        </div>
      </div>
      <p className="orelse">
        {busy ? 'It’s busy. ' : ''}About half a minute.{' '}
        <button type="button" onClick={close}>
          Tell me later
        </button>
      </p>
    </>
  )
}
