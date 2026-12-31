// A letter the way somebody hears it. They chose the voice, and nothing ever says that it's theirs. The sound is kept nowhere.
import { asFault, FAULTS, type FaultCode } from '@kakite/core/faults'
import { namesChanged } from '@kakite/core/signing/same-words'
import type { Body, Change } from '@kakite/core/things'
import type { Voice } from '@kakite/core/ways'
import { baseOf, ENGLISH, languageName } from '@kakite/core/languages'
import { useQueryClient } from '@tanstack/react-query'
import { Pause, Play } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { cannotSay, sayIt, VOICES } from '../data/answering.ts'
import { setWays, useWays } from '../data/me.ts'
import { useNote } from './note.tsx'
import type { useSendOut } from './send-out.tsx'
import { Own } from './signer.tsx'

/** The last one that was made. Going back to it costs them nothing, and a browser only hands it on right after a press. */
let lately: { of: string; sound: Promise<Blob> } | undefined

/** The one in front of them. "Send" is about how it sounds then, and not about its words. */
let inFront: { id: string; send: () => void } | undefined
/** Says whether there is one. */
export function sendsVoice(id: string): boolean {
  if (inFront?.id !== id) return false
  inFront.send()
  return true
}

type Props = { note: Change; out: ReturnType<typeof useSendOut>; /** Rather the words. */ words: () => void }
export function Voiced({ note, out, words }: Props) {
  const client = useQueryClient(),
    tell = useNote(),
    { voice } = useWays(),
    why = cannotSay(note),
    its = note.words,
    of = `${voice} ${its}`
  const [got, setGot] = useState<{ of: string; sound?: Blob; why?: FaultCode }>(),
    now = got?.of === of ? got : undefined
  useEffect(() => {
    if (!voice || why || now) return
    let isHere = true
    if (lately?.of !== of) lately = { of, sound: sayIt(client, its, voice) }
    lately.sound.then(
      (sound) => {
        if (isHere) setGot({ of, sound })
      },
      (error) => {
        if (lately?.of === of) lately = undefined
        if (isHere) setGot({ of, why: asFault(error).code })
      },
    )
    return () => {
      isHere = false
    }
  }, [client, its, now, of, voice, why])
  const { sound } = now ?? {},
    { id } = note,
    isHeard = out.is === 'heard'
  const give = (it: Blob) => void out.sendVoice(it).catch((error) => tell({ words: asFault(error).says })),
    send = useEffectEvent(() => {
      if (isHeard) void out.send()
      else if (sound) give(sound)
      else tell({ words: 'I’m still making it. Say it once more in a moment.' })
    })
  const isThere = Boolean(voice) && !why && !now?.why
  useEffect(() => {
    if (!isThere) return
    const mine = { id, send: () => send() }
    inFront = mine
    return () => {
      if (inFront === mine) inFront = undefined
    }
  }, [id, isThere])
  const choose = (one: Voice) =>
    void setWays(client, { voice: one }).catch((error) => tell({ words: asFault(error).says }))
  const rather = (
    <button type="button" className={sound ? 'dark' : 'dark white'} onClick={words}>
      Send the words
    </button>
  )

  if (why) {
    const { language = ENGLISH } = note.body as Body<'note'>
    return (
      <>
        <p className="fine">
          {why === 'long'
            ? 'It’s too long for a voice message.'
            : `My voice speaks only English, and this is in ${languageName(baseOf(language))}.`}
        </p>
        <div className="gap">{rather}</div>
      </>
    )
  }
  if (!voice)
    return (
      <>
        <p className="fine">
          Which voice should they hear? I’ll use it every time. Sign-Speak says it, and may keep the words to learn
          from.
        </p>
        <div className="gap">
          {VOICES.map(([one, says]) => (
            <button key={one} type="button" className="dark white" onClick={() => choose(one)}>
              {says}
            </button>
          ))}
        </div>
      </>
    )
  if (now?.why)
    return (
      <>
        <p className="fine">
          <Own>{FAULTS[now.why].says}</Own>
        </p>
        <div className="gap">
          {rather}
          {FAULTS[now.why].again && (
            <button type="button" className="dark" onClick={() => setGot(undefined)}>
              Try again
            </button>
          )}
        </div>
      </>
    )
  // They've given it away. In case it said a name badly, the words go after it.
  if (isHeard)
    return (
      <>
        <p className="fine">Now the words, so they can read them too. It can say a name wrong.</p>
        <div className="gap">
          <button type="button" className="dark white" onClick={() => void out.send()}>
            Send the words
          </button>
          <button type="button" className="dark" onClick={out.enough}>
            Without them
          </button>
        </div>
      </>
    )
  const other = VOICES.find(([one]) => one !== voice)!
  return (
    <>
      {sound ? (
        <Player key={of} sound={sound} />
      ) : (
        <p className="fine player" role="status">
          <span className="spinner" aria-hidden />
          Making it
        </p>
      )}
      {sound && namesChanged('', its).added.length > 0 && <p className="fine">It can say a name wrong.</p>}
      {out.is === 'saved' ? (
        <p className="fine">It’s in your downloads. Give it to them from there, and then the words.</p>
      ) : (
        out.is === 'press' && <p className="fine">Press it once more, and pick the app. That needs your finger.</p>
      )}
      {sound && (
        <div className="gap">
          <button type="button" className="dark white" onClick={() => give(sound)}>
            Send it as a voice message
          </button>
          {rather}
          <button type="button" className="dark" onClick={() => choose(other[0])}>
            {other[1]}
          </button>
        </div>
      )}
    </>
  )
}

const asTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
/** What comes back is always 48 kilobits a second, so how long it is can be known before anything has played. */
const BYTES_A_SECOND = 6_000

/** For a hearing friend's ear, before it goes. */
function Player({ sound }: { sound: Blob }) {
  const its = useRef<HTMLAudioElement>(undefined),
    long = Math.max(1, Math.round(sound.size / BYTES_A_SECOND)),
    [at, setAt] = useState(0),
    [isOn, setIsOn] = useState(false)
  useEffect(() => {
    const address = URL.createObjectURL(sound),
      audio = Object.assign(new Audio(), { preload: 'none', src: address }),
      goes = () => setAt(audio.currentTime),
      stands = () => {
        setIsOn(!audio.paused)
        if (audio.ended) setAt(0)
      }
    for (const what of ['play', 'pause', 'ended']) audio.addEventListener(what, stands)
    audio.addEventListener('timeupdate', goes)
    its.current = audio
    return () => {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      its.current = undefined
      URL.revokeObjectURL(address)
    }
  }, [sound])
  return (
    <div className="player">
      <button
        type="button"
        className="hand"
        aria-label={isOn ? 'Stop' : 'Play it'}
        onClick={() => {
          if (isOn) its.current?.pause()
          else void its.current?.play().catch(() => {})
        }}
      >
        {isOn ? <Pause size={21} aria-hidden /> : <Play size={21} aria-hidden />}
      </button>
      <span className="goes" aria-hidden>
        <i style={{ transform: `scaleX(${Math.min(1, at / long)})` }} />
      </span>
      <span className="long">{asTime(isOn || at ? Math.min(at, long) : long)}</span>
    </div>
  )
}
