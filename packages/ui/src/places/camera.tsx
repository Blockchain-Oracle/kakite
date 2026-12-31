// Your camera: what I see of you, which one I use, and starting with a wave.
import type { Fault } from '@kakite/core/faults'
import { cameraAllowed, camerasHere, PHONE_CAMERA } from '@kakite/core/signing/camera'
import { getHandFinder } from '@kakite/core/signing/hands'
import { checkCamera, type Says } from '@kakite/core/signing/looking'
import type { Seen } from '@kakite/core/signing/seen'
import type { Side } from '@kakite/core/signing/watching'
import { Check, Smartphone, Video, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useCameraNow, useIsPhone, usePhone } from '../use/phone-camera.ts'
import { useCamera } from '../use/camera.ts'
import { useAudience } from '../look/audience.ts'
import { Own } from '../frame/signer.tsx'
import { Shown } from '../frame/signing/frame.tsx'
import { useTakesCamera } from '../use/waves.ts'
import { Go } from '../parts/which-window.tsx'
import { Button } from '../parts/button.tsx'
import { Choice } from '../parts/pick.tsx'
import { Setting, SwitchSetting } from '../parts/switch.tsx'
import { useEngine } from '../use/provider.tsx'

const SAYS: Record<Says, string> = {
  hands: 'I can see your hands.',
  'no-hands': 'Lift your hands.',
  dark: 'Too dark. Turn on a light.',
  close: 'Move back a little.',
  'cant-tell': 'I can’t look for hands in this browser. Signing still works.',
}

const HANDS: readonly (readonly [Side, string])[] = [
  ['left', 'Left hand'],
  ['right', 'Right hand'],
]

export function CameraPart() {
  const engine = useEngine()
  const { id, yes, waves = false, phone, hand = 'right' } = useCamera()
  const isPhone = useIsPhone(),
    now = usePhone(),
    through = useCameraNow(),
    isPhoneHere = through === PHONE_CAMERA,
    isAway = id === PHONE_CAMERA && !isPhoneHere
  // A phone that comes is shown at once, until they say otherwise.
  const [said, setOn] = useState<boolean>(),
    on = said ?? isPhoneHere
  const [lost, setLost] = useState<Fault>(),
    [times, setTimes] = useState(0)
  const cameras = useCameras(on)
  const start = () => {
    setLost(undefined)
    setOn(true)
  }
  // A phone that fell asleep isn't the end: it's looked for once more, and then another camera stands in.
  const stopped = (why: Fault) => {
    if (isPhoneHere && why.code === 'camera-gone') return setTimes(times + 1)
    setLost(why)
    setOn(false)
  }
  const all = [
    ...cameras.map((one, at) => ({ ...one, name: one.name || `Camera ${at + 1}` })),
    ...(phone ? [{ id: PHONE_CAMERA, name: `Your ${phone.name}` }] : []),
  ]
  // You said yes to it before, and so did the browser. Then the page shows what it's about at once.
  useEffect(() => {
    if (yes)
      void cameraAllowed().then((state) => {
        if (state === 'granted') setOn(true)
      })
  }, [yes])
  return (
    <>
      <div className="cam">
        {on ? (
          <Mine key={`${through} ${times}`} camera={through} off={() => setOn(false)} lost={stopped} />
        ) : (
          <div className="cam-off">
            <Button onClick={start}>
              <Video size={19} aria-hidden />
              {lost ? 'Try again' : 'See what I see'}
            </Button>
          </div>
        )}
        {lost && (
          <p className="soft" role="status">
            <Own>{lost.says}</Own>
            {lost.code === 'camera-off' && ' Switch it on beside the address, at the top.'}
          </p>
        )}
      </div>
      {all.length > 1 && (
        <>
          <h2 className="part">Which camera</h2>
          <div className="list" role="radiogroup" aria-label="Which camera">
            {all.map((one, at) => {
              const mine = id ? one.id === id : at === 0
              return (
                <button
                  key={one.id}
                  type="button"
                  role="radio"
                  aria-checked={mine}
                  className="item bare"
                  onClick={() => {
                    engine.camera.change({ id: one.id })
                    setLost(undefined)
                  }}
                >
                  <span>
                    <b>{one.name}</b>
                    {one.id === PHONE_CAMERA && isAway && (
                      <small>
                        {now?.state === 'elsewhere'
                          ? 'Another window uses it'
                          : 'Not there. Press “Be the camera” on it.'}
                      </small>
                    )}
                  </span>
                  {mine && <Check size={21} aria-hidden />}
                </button>
              )
            })}
          </div>
        </>
      )}
      {isPhone === false && (!phone || isAway) && (
        <p className="gap or-phone">
          <Go className="btn plain" to={['you', 'camera', 'phone']}>
            <Smartphone size={19} aria-hidden />
            {phone ? 'Show the square again' : 'Use my phone'}
          </Go>
        </p>
      )}
      {isPhone && (
        <Setting name="Use this phone as my computer’s camera">
          <Go className="btn plain" to={['you', 'camera', 'phone']}>
            Set it up
          </Go>
        </Setting>
      )}
      <Setting name="I sign with">
        <Choice name="I sign with" of={HANDS} now={hand} change={(to) => engine.camera.change({ hand: to })} />
      </Setting>
      <SwitchSetting
        name="Start with a wave"
        why="The camera stays on for this."
        on={waves}
        change={(to) => engine.camera.change({ waves: to })}
      />
    </>
  )
}

/** What I'd send, and whether it's good enough to read. The camera goes off with it. */
function Mine({ camera, off, lost }: { camera: string | undefined; off: () => void; lost: (why: Fault) => void }) {
  const [says, setSays] = useState<Says>(),
    [picture, setPicture] = useState<Seen>()
  const [gone] = useState(() => lost)
  const { sharing } = useAudience()
  useTakesCamera()
  useEffect(() => {
    void getHandFinder()
    return checkCamera({
      camera,
      shown: setPicture,
      says: setSays,
      lost: gone,
    })
  }, [camera, gone])
  return (
    <>
      <div className="cam-on">
        {picture && <Shown picture={picture} />}
        {sharing && (
          <p className="hidden-preview-note" role="status">
            Preview hidden while sharing
          </p>
        )}
        <button type="button" className="shut" aria-label="Turn the camera off" onClick={off}>
          <X size={21} aria-hidden />
        </button>
      </div>
      <p className="says" role="status">
        {says === 'hands' && <Check size={20} aria-hidden />}
        {says ? SAYS[says] : picture ? 'Looking for your hands' : 'Opening your camera'}
      </p>
    </>
  )
}

/** Browsers tell their names only once one of them was allowed, so it's asked again when yours comes on. */
function useCameras(on: boolean) {
  const [all, setAll] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    const look = () => void camerasHere().then(setAll)
    look()
    const later = on ? setTimeout(look, ASK_NAMES_AFTER_MS) : undefined
    navigator.mediaDevices?.addEventListener('devicechange', look)
    return () => {
      clearTimeout(later)
      navigator.mediaDevices?.removeEventListener('devicechange', look)
    }
  }, [on])
  return all
}
const ASK_NAMES_AFTER_MS = 1_500
