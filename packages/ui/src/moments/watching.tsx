// One time that you sign: the camera is on, and it's read while you do it.
import { TAKE_BACK_MS } from '@kakite/core/signing/numbers'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { useAudience } from '../look/audience.ts'
import { AppIdeas } from '../frame/app-ideas.tsx'
import { useCameraSize } from '../use/size.ts'
import { CameraFrame } from './lid.tsx'
import { FromFilm } from './from-film.tsx'
import { signedOf, type Desk, type Signed } from '../engine/signed.ts'
import { NoCamera, Nothing, Opening, seesNothing, Stopped, troubleIn, useOthers } from './camera-trouble.tsx'
import { useTurn } from '../use/turn.ts'
import { useFacts } from '../use/now.ts'
import { useIsNotch } from '../parts/which-window.tsx'
import { useEngine } from '../use/provider.tsx'

export type SigningProps = {
  desk?: Desk | undefined
  /** What stands under the picture while you may begin. Usually nothing: the line says that it sees you. */
  says?: ReactNode
  appIdeas?: boolean
  preview?: (ready: boolean) => void
  got: (words: string, signed: Signed) => void
  /** `isIdle`: nobody pressed anything. No hands came for a while, or nobody was there. */
  close: (isIdle?: boolean) => void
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

export function Watching({
  desk,
  appIdeas,
  preview,
  says,
  got,
  close,
  type,
  again,
  stays = false,
  isQuiet = false,
  isAnswered = false,
  began,
}: SigningProps & { again: () => void }) {
  const engine = useEngine()
  const { turn, given, pending, finished, stillHere } = useTurn(stays, isAnswered, desk)
  const now = useSyncExternalStore(turn.listen, () => turn.now)
  const { phase } = now

  const give = (words: string) => {
    engine.camera.signedWith(turn.leads)
    got(words, signedOf(engine, words, turn))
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
    const over = setTimeout(() => close(), TAKE_BACK_MS)
    return () => clearTimeout(over)
  }, [phase, close])

  const [hasBegun, setHasBegun] = useState(false),
    begins = useEffectEvent(() => began?.())
  if (now.signing && !hasBegun) setHasBegun(true)
  useEffect(() => {
    if (hasBegun) begins()
  }, [hasBegun])

  const { busy, signing, fold, small, expand: bigger } = desk ?? {},
    active = turn.signed,
    capturing = phase !== 'watching' || active || pending > 0
  useLayoutEffect(() => busy?.(capturing), [busy, capturing])
  useLayoutEffect(() => () => busy?.(false), [busy])
  useLayoutEffect(() => signing?.(active), [signing, active])
  useLayoutEffect(() => () => signing?.(false), [signing])
  const isIdle = recover || ((stays || desk) && phase === 'nothing') || (isQuiet && phase === 'failed')
  const leave = useEffectEvent(() => close(phase === 'nothing'))
  useEffect(() => {
    if (isIdle) leave()
  }, [isIdle])
  const stop = useEffectEvent(() => {
    if (turn.signed && phase !== 'stopped') turn.stop()
    else close()
  })
  useKeys(turn, Boolean(desk), stop)

  const isResting = (stays && !hasBegun) || Boolean(desk && !active),
    isWithOthers = useOthers(now),
    { toSend } = useFacts(),
    isNotch = useIsNotch(),
    // On a page the card itself says whose it is to send.
    means = !isWithOthers ? undefined : !toSend ? 'read' : isNotch ? 'send' : undefined,
    // Slow internet is said before the first sentence. Said afterwards too, the big picture would never step aside.
    isWeak = now.weak && !hasBegun,
    trouble = phase === 'watching' ? troubleIn({ ...now, weak: isWeak }, isResting, means) : undefined
  useEffect(() => {
    if (!isWithOthers) return
    engine.first.put({ another: true })
    return () => engine.first.put({ another: false })
  }, [engine, isWithOthers])
  const size = useCameraSize(!isQuiet && !trouble, small)
  const { shrink, expand, pin } = size
  const previous = useRef(fold)
  useLayoutEffect(() => {
    if (fold !== previous.current) shrink()
    previous.current = fold
  }, [fold, shrink])
  useLayoutEffect(() => {
    if (bigger) expand()
  }, [bigger, expand])
  useLayoutEffect(() => {
    if (now.signing) pin()
  }, [now.signing, pin])
  useLayoutEffect(() => {
    if (finished) {
      engine.camera.signedWith(turn.leads)
      shrink()
    }
  }, [engine, finished, shrink, turn])
  const { sharing, quiet } = useAudience()
  const isIdleInApps = Boolean(
    !quiet && appIdeas && !hasBegun && !now.signing && !isQuiet && phase === 'watching' && now.picture && !trouble,
  )
  useEffect(() => {
    if (!isIdleInApps || !preview) return
    preview(true)
    return () => preview(false)
  }, [isIdleInApps, preview])

  // Only its hands-finder is needed then, and nobody sees it.
  if (isIdle || isQuiet) return null
  if (phase === 'failed') return <NoCamera now={now} again={again} type={type} close={close} />
  if (phase === 'nothing') return <Nothing again={again} type={type} close={close} />
  if (phase === 'stopped') return <Stopped now={now} goOn={turn.begin} close={close} />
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
  const isReading = phase === 'reading' || phase === 'read',
    words = sharing ? '' : now.words
  const frame = (idea?: ReactNode) => (
    <CameraFrame
      picture={now.picture}
      moves={seesNothing(now) ? undefined : turn}
      reads={isReading || (pending > 0 && !now.signing)}
      size={isReading ? undefined : size}
      isTrouble={Boolean(trouble)}
      canMove={Boolean(desk)}
      pick={now.help === 'two' && !isReading ? turn.pick : undefined}
      quietly={
        isReading || pending
          ? 'Reading your signs'
          : sharing
            ? 'Camera on. Your picture is hidden while you share.'
            : ''
      }
      says={
        phase === 'opening' ? (
          <Opening />
        ) : trouble ? (
          <p className="say">{trouble}</p>
        ) : words ? (
          <p className="say got">{words}</p>
        ) : isReading ? (
          <p className="say">Reading your signs</p>
        ) : (
          (idea ?? says) && <p className="say">{idea ?? says}</p>
        )
      }
      acts={
        now.blind && !isReading ? (
          <button type="button" className="main" onClick={turn.done}>
            I’m done
          </button>
        ) : undefined
      }
      close={desk ? close : stop}
    />
  )
  return isIdleInApps ? <AppIdeas paused={size.small}>{frame}</AppIdeas> : frame()
}

function useKeys(turn: ReturnType<typeof useTurn>['turn'], isContinuous: boolean, stops: () => void) {
  const stop = useEffectEvent(stops)
  useEffect(() => {
    const keys = (press: KeyboardEvent) => {
      if (press.defaultPrevented || press.isComposing) return
      if (isContinuous && turn.now.phase === 'watching') {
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
  }, [isContinuous, turn])
}
