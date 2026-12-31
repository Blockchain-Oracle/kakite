// Your phone beside your computer, as its camera. The computer shows a square, and the phone that looks at it becomes the camera.
import type { Fault } from '@kakite/core/faults'
import { beCamera, type CameraNow } from '@kakite/core/phone/phone'
import { addressOf } from '@kakite/core/places'
import { PHONE_CAMERA } from '@kakite/core/signing/camera'
import { Video } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { wayToComputer } from '../engine/phone-camera.ts'
import { useIsPhone, useMyComputer, useNewSquare, usePhone } from '../use/phone-camera.ts'
import { useNote } from '../use/note.ts'
import { useWhere } from '../parts/which-window.tsx'
import { Button } from '../parts/button.tsx'
import { thisDevice } from '@kakite/core/device/name'
import { SquareCode } from '../parts/square-code.tsx'
import { CloseWhole, Whole, WholeTitle } from '../parts/whole.tsx'
import { useEngine } from '../use/provider.tsx'

export function PhoneCamera() {
  const isPhone = useIsPhone()
  if (isPhone === undefined) return null
  return isPhone ? <OnThePhone /> : <OnTheComputer />
}

function OnTheComputer() {
  const engine = useEngine()
  const { room, why, again } = useNewSquare(),
    now = usePhone(),
    { go } = useWhere(),
    note = useNote()
  const came = useEffectEvent((name: string) => {
    if (room) engine.camera.change({ id: PHONE_CAMERA, phone: { room, name } })
    note({ words: `Your ${name} sees you now` })
    go(addressOf('you', 'camera'))
  })
  useEffect(() => {
    if (now?.state === 'ready') came(now.name ?? 'phone')
  }, [now])
  return (
    <div className="phonecam">
      {room ? (
        <SquareCode
          of={`${location.origin}${addressOf('you', 'camera', 'phone')}#${room}`}
          label="A square for your phone’s camera"
        />
      ) : (
        <div className="square-code" data-empty role="status">
          {why ? (
            <>
              <p>{why.says}</p>
              <Button look="plain" onClick={again}>
                Try again
              </Button>
            </>
          ) : (
            <>
              <span className="spinner" aria-hidden />
              <span className="sr">Making a square</span>
            </>
          )}
        </div>
      )}
      <ol className="how3">
        <li>Point your phone’s camera at the square.</li>
        <li>Press “Be the camera”.</li>
        <li>Stand your phone beside the screen.</li>
      </ol>
    </div>
  )
}

function OnThePhone() {
  const room = useMyComputer(),
    [isOn, setOn] = useState(false),
    [lost, setLost] = useState<Fault | 'taken'>()
  if (!room) {
    return (
      <ol className="how3">
        <li>Open Kakite on your computer.</li>
        <li>Under You, Your camera, press “Use my phone”.</li>
        <li>Point this phone’s camera at the square.</li>
      </ol>
    )
  }
  return (
    <div className="be-it">
      {lost ? (
        <p role="status">{lost === 'taken' ? 'Another phone is the camera now.' : lost.says}</p>
      ) : (
        <p>Stand me beside your computer.</p>
      )}
      <Button
        onClick={() => {
          setLost(undefined)
          setOn(true)
        }}
      >
        <Video size={20} aria-hidden />
        Be the camera
      </Button>
      {isOn && (
        <Being
          room={room}
          stop={() => setOn(false)}
          lost={(why) => {
            setLost(why)
            setOn(false)
          }}
        />
      )}
    </div>
  )
}

/** The whole screen, because this is all the phone does meanwhile. */
function Being({ room, stop, lost }: { room: string; stop: () => void; lost: (why: Fault | 'taken') => void }) {
  const [now, setNow] = useState<CameraNow>({ state: 'looking', sleeps: false }),
    shown = useRef<HTMLVideoElement>(null)
  const { state, picture, computer, sleeps } = now
  const gone = useEffectEvent(lost)
  const engine = useEngine()
  useEffect(() => engine.turns.takes({ page: document }), [engine])
  useEffect(
    () => beCamera({ room, phone: thisDevice(), way: wayToComputer, changed: setNow, lost: (why) => gone(why) }).close,
    [room],
  )
  useEffect(() => {
    if (shown.current) shown.current.srcObject = picture ?? null
  }, [picture])
  return (
    <Whole className="being" open close={stop}>
      <video ref={shown} data-off={picture ? undefined : ''} autoPlay muted playsInline aria-hidden />
      <WholeTitle role="status">
        {state === 'looking'
          ? 'Looking for your computer'
          : picture
            ? `Your ${computer ?? 'computer'} sees you`
            : 'Off until you sign'}
      </WholeTitle>
      {sleeps && <p>Keep this screen on.</p>}
      <CloseWhole className="dark">Stop</CloseWhole>
    </Whole>
  )
}
