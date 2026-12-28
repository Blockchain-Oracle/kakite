// Your camera: what I see of you, which one I use, and starting with a wave.
import type { Fault } from '@kakite/core/faults'
import { camerasHere } from '@kakite/core/signing/camera'
import { getHandFinder } from '@kakite/core/signing/hands'
import { checkCamera, type Says } from '@kakite/core/signing/looking'
import { Check, Video, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { setCamera, useCamera } from '../data/signing.ts'
import { useTakesCamera } from '../frame/waves.ts'
import { Button } from '../parts/button.tsx'
import { SwitchSetting } from '../parts/settings.tsx'

const SAYS: Record<Says, string> = {
  hands: 'I can see your hands.',
  'no-hands': 'Lift your hands, so I can see them.',
  dark: 'It’s too dark to see your hands. Turn on a light.',
  close: 'You’re very close. Move back a little.',
  'cant-tell': 'I can’t look for hands in this browser. You can still sign, and tell me when you’re done.',
}

export function CameraPart() {
  const { id, waves = false } = useCamera()
  const [on, setOn] = useState(false)
  const [lost, setLost] = useState<Fault>()
  const cameras = useCameras(on)
  const start = () => { setLost(undefined); setOn(true) }
  return (
    <>
      <div className="cam">
        {on ? <Mine key={id} camera={id} off={() => setOn(false)} lost={(why) => { setLost(why); setOn(false) }} /> : <div className="cam-off"><Button onClick={start}><Video size={19} aria-hidden />{lost ? 'Try again' : 'See what I see'}</Button></div>}
        {!on && <p className="soft" role="status">{lost ? `${lost.says}${lost.code === 'camera-off' ? ' Switch it on beside the address, at the top.' : ''}` : waves ? 'I’m only waiting for your wave. Nobody sees this picture but you.' : 'The camera is off. Nobody sees this picture but you.'}</p>}
      </div>
      {cameras.length > 1 && (
        <>
          <h2 className="part">Which camera</h2>
          <div className="list" role="radiogroup" aria-label="Which camera">
            {cameras.map((one, at) => { const mine = id ? one.id === id : at === 0; return <button key={one.id} type="button" role="radio" aria-checked={mine} className="item bare" onClick={() => setCamera({ id: one.id })}><span><b>{one.name || `Camera ${at + 1}`}</b></span>{mine && <Check size={21} aria-hidden />}</button> })}
          </div>
        </>
      )}
      <SwitchSetting name="Start with a wave" why="The camera stays on for this, while Kakite is in front of you. Nothing is sent until you wave." on={waves} change={(to) => setCamera({ waves: to })} />
    </>
  )
}

/** What I'd send, and whether it's good enough to read. The camera goes off with it. */
function Mine({ camera, off, lost }: { camera: string | undefined; off: () => void; lost: (why: Fault) => void }) {
  const box = useRef<HTMLDivElement>(null), [says, setSays] = useState<Says>()
  const [gone] = useState(() => lost)
  useTakesCamera()
  useEffect(() => {
    void getHandFinder()
    return checkCamera({ camera, shown: (picture) => box.current?.replaceChildren(picture), says: setSays, lost: gone })
  }, [camera, gone])
  return (
    <>
      <div className="cam-on">
        <div className="mirror" ref={box} aria-hidden />
        <button type="button" className="over stop" aria-label="Turn the camera off" onClick={off}><X size={21} aria-hidden /></button>
      </div>
      <p className="says" role="status">{says === 'hands' && <Check size={20} aria-hidden />}{says ? SAYS[says] : 'Opening your camera'}</p>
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
    return () => { clearTimeout(later); navigator.mediaDevices?.removeEventListener('devicechange', look) }
  }, [on])
  return all
}
const ASK_NAMES_AFTER_MS = 1_500
