import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { letterFilm } from '@app/core/constants/reading'
import { MESSAGE } from '@app/core/constants/samples'
import { EXAMPLE_VIDEO } from '@app/core/constants/videos'
import { callWords } from '@app/core/i18n/calls'
import { connectedWords } from '@app/core/i18n/connected'
import { frontWords } from '@app/core/i18n/front'
import { keyCaps, macWords } from '@app/core/i18n/mac'
import { readingWords } from '@app/core/i18n/reading'
import { signingWords } from '@app/core/i18n/signing'
import { createSights, type Sights } from '@app/core/signing/sights'
import { CallHead, Voice } from '@app/ui/calls/call-parts'
import { Captions } from '@app/ui/calls/captions'
import { Sheet } from '@app/ui/components/sheet'
import { FrontStrip } from '@app/ui/front/front-strip'
import { Shell } from '@app/ui/panel/shell'
import { StageBody } from '@app/ui/panel/stage-body'
import { LetterText } from '@app/ui/reading/letter-text'
import { Signing } from '@app/ui/reading/signing'
import { Paper } from '@app/ui/signing/paper'
import type { SentenceAct } from '@app/ui/signing/sentence'
import { AT_REST } from '@app/ui/signing/view'
import { You } from '@app/ui/signing/you'
import { clock } from '@app/ui/videos/film-strip'
import { appIcon, type FilmName } from '../landing/films'
import { HAND_TRACKS } from '../landing/hand-tracks'
import { GMAIL, LETTER_LINES, type Scene, VIDEO_LINES } from './tour-scenes'

// The product's own parts, in English, told what to show. Nothing on this stage can be pressed: the key under it opens the real one.
const nothing = () => {}
const ACT: SentenceAct = {
  show: nothing, writeIn: nothing, translateAgain: nothing, openShortcut: nothing, teach: nothing, reportMisread: () => Promise.resolve(),
  edit: nothing, revert: nothing, pickSecond: nothing, keepFirst: nothing, checkAgain: nothing, writeInstead: nothing, changePlan: nothing, answer: nothing, done: nothing, lookAgain: nothing, lookOnTheWeb: nothing, askAgain: nothing, signIt: nothing,
}
const [signing, front, reading, calls, connected] = [signingWords('en'), frontWords('en'), readingWords('en'), callWords('en'), connectedWords('en')]
const mac = macWords('en')
const SAM = { text: MESSAGE }
const LATE_CLIP = { clip: '/samples/late.mp4', mirrored: false }

/** Her hands, as they were followed in the film, so the line on the sheet is really hers. */
function useHands(sights: Sights, film: FilmName | undefined) {
  useEffect(() => {
    if (!film) return
    const { main, other } = HAND_TRACKS[film]
    const began = performance.now()
    const hand = (x: number, height = 0) => Array.from({ length: 21 }, () => ({ x, y: 1 - height / 99 }))
    const timer = setInterval(() => {
      const at = Math.floor(((performance.now() - began) / 1_000) * 15)
      const both = [hand(0.35, main[at]), hand(0.65, other[at])]
      sights.tell({ hands: at < main.length ? both : [], dark: false })
    }, 66)
    return () => clearInterval(timer)
  }, [sights, film])
}

function OnSheet({ view = AT_REST, read, hands, message }: Extract<Scene, { on: 'sheet' }>) {
  const [sights] = useState(createSights)
  useHands(sights, hands ?? (view.phase === 'signing' ? 'thursday' : undefined))
  return (
    <>
      <div className="tour-her">
        <You view={view} words={signing} />
      </div>
      <div className="tour-sheet">
        <Paper
          view={view}
          text=""
          onText={nothing}
          // A card keeps for itself that it was sent, so the sent one is another card.
          read={read && { id: read.task?.isDone ? 'done' : read.text, view: read }}
          act={ACT}
          language="en"
          words={signing}
          sights={sights}
          samples={[]}
          onSample={nothing}
          onNear={nothing}
          onClear={nothing}
          onDoIt={nothing}
          onRewrite={nothing}
          send={message && { name: connected.send.it, app: GMAIL, with: connected.send.with(GMAIL.name), go: nothing }}
          about={message && { empty: front.empty, strip: <FrontStrip front={SAM} isLooking={false} isSmall={message === 'line'} isCompared={false} words={front} onSignIt={nothing} onStop={nothing} /> }}
        />
      </div>
    </>
  )
}

const OnLetter = ({ at, isPlaying }: { at: number; isPlaying: boolean }) => (
  <>
    <Signing film={letterFilm(at)} take={1} isPlaying={isPlaying} label={reading.signer} onEnded={nothing} className="tour-her" />
    <div className="tour-sheet">
      <Sheet name={reading.title}>
        <LetterText lines={LETTER_LINES} shortCount={0} at={at} onGo={nothing} onWord={nothing} names={reading} />
      </Sheet>
    </div>
  </>
)

/** The line that's being signed stands under the picture, and lights up beside it. */
function OnVideo({ isPlaying }: { isPlaying: boolean }) {
  const film = useRef<HTMLVideoElement>(null)
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (isPlaying) void film.current?.play().catch(nothing)
    else film.current?.pause()
  }, [isPlaying])
  const line = VIDEO_LINES.findLast(({ from }) => from <= now)
  return (
    <>
      <div className="tour-her tour-film video-room shown-room">
        <video ref={film} src={EXAMPLE_VIDEO} muted playsInline preload="metadata" onTimeUpdate={({ currentTarget }) => setNow(currentTarget.currentTime)} />
        <p lang="en" className="shown-words">
          {line && now <= line.to + 0.6 && line.text}
        </p>
      </div>
      <div className="tour-sheet">
        <Sheet name="The lines">
          <ul className="-mx-2 grid gap-1">
            {VIDEO_LINES.map((one, i) => (
              <li key={one.from} data-now={one === (line ?? VIDEO_LINES[0])} className="line">
                <span className="line-go">
                  <span className="tour-still" style={{ backgroundPosition: `${(i / (VIDEO_LINES.length - 1)) * 100}% 0` }} />
                  <time>{clock(one.from)}</time>
                </span>
                <p lang="en" className="line-write px-2">
                  {one.text}
                </p>
              </li>
            ))}
          </ul>
        </Sheet>
      </div>
    </>
  )
}

/** How loud somebody is while they talk. */
const talking = () => 0.45 + 0.4 * Math.sin(performance.now() / 90) * Math.sin(performance.now() / 370)
const silent = () => 0

function OnCall({ view = AT_REST, said, voice }: Extract<Scene, { on: 'call' }>) {
  const [startedAt] = useState(() => performance.timeOrigin + performance.now())
  return (
    <>
      <div className="tour-her">
        <You view={view} words={signing} />
      </div>
      <div className="tour-sheet">
        <section className="tour-call">
          <CallHead now={{ step: 'on', startedAt }} words={calls} onEnd={nothing} />
          <Captions said={said} words={calls} className="min-h-0 flex-1" />
          <Voice now={{ saying: voice === 'yours' ? 'y' : undefined }} level={voice ? talking : silent} words={calls} />
        </section>
      </div>
    </>
  )
}

const STAGE = { near: nothing, sign: nothing, signHere: nothing, signAgain: nothing, another: nothing, stop: nothing, cancel: nothing, undo: nothing, retry: nothing, doIt: nothing }
const CHAT = { name: 'Slack', isOurs: false }
const CAMERA = { housing: { width: 185, height: 37 }, menuBar: 37, spot: 'top' } as const
const caps = (keys: string) => keyCaps(keys, 'en').join(' ')

/** The panel that hangs from a Mac's camera, over the chat they're in. */
function OnMac({ view = AT_REST, read, isPut = false }: Extract<Scene, { on: 'mac' }>) {
  const [sights] = useState(createSights)
  useHands(sights, view.phase === 'signing' ? 'late' : undefined)
  return (
    <div className="tour-mac studio">
      <div className="tour-screen">
        <div className="tour-bar">
          <img src={appIcon('apple')} alt="" width={14} height={16} />
          <strong>{CHAT.name}</strong>
          <span>10:00</span>
        </div>
        <div className="tour-window">
          <div className="tour-window-top">
            <i />
            <i />
            <i />
            <span>
              <img src={appIcon('slack')} alt="" width={20} height={20} /> {CHAT.name}
            </span>
          </div>
          <div className="tour-chat" lang="en">
            <p>
              <strong>Sam Rivera</strong> Room 4 is ours until noon.
            </p>
            <p>
              <strong>Dana Ortiz</strong> We’re all here. Are you close?
            </p>
            <p className="tour-box" data-in={isPut}>
              <span>I’m running late. Please start without me.</span>
            </p>
          </div>
        </div>
        <Shell
          screen={CAMERA}
          label={mac.panel.label}
          isResting={false}
          isOpen={!isPut}
          wide={isPut ? 'strip' : read ? 'check' : 'sign'}
          left={
            <>
              <img src={appIcon('slack')} alt="" />
              <span>{isPut ? mac.panel.done.put(CHAT.name) : CHAT.name}</span>
            </>
          }
          right={<button type="button">{isPut ? mac.panel.done.undo : <X aria-hidden />}</button>}
        >
          {!isPut && (
            <StageBody
              view={view}
              read={read && { id: read.text, view: read, shot: LATE_CLIP }}
              sights={sights}
              words={signing}
              mac={mac}
              language="en"
              target={CHAT}
              signCaps={caps('Alt+Space')}
              actCaps={caps('Alt+Shift+Space')}
              act={STAGE}
              review={ACT}
              onPut={nothing}
              onSend={nothing}
              onCopy={nothing}
              onClose={nothing}
              onTyping={nothing}
            />
          )}
        </Shell>
      </div>
    </div>
  )
}

export function TourStage({ scene, isPlaying }: { scene: Scene; isPlaying: boolean }) {
  return (
    <div className="tour-stage" aria-hidden inert data-on={scene.on}>
      {scene.on === 'sheet' ? (
        <OnSheet {...scene} />
      ) : scene.on === 'letter' ? (
        <OnLetter at={scene.at} isPlaying={isPlaying} />
      ) : scene.on === 'video' ? (
        <OnVideo isPlaying={isPlaying} />
      ) : scene.on === 'call' ? (
        <OnCall {...scene} />
      ) : (
        <OnMac {...scene} />
      )}
    </div>
  )
}
