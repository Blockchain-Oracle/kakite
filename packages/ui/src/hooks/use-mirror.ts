import { useEffect, useState } from 'react'
import type { CameraTrouble } from '@app/core/signing/camera'
import { type CameraChoice, type Seeing, listCameras, openMirror } from '@app/core/signing/mirror'
import { createSights } from '@app/core/signing/sights'

/** Your own camera, only while the screen that asks for it is open. */
export function useMirror(deviceId?: string) {
  const [sights] = useState(createSights)
  const [stream, setStream] = useState<MediaStream>()
  const [seeing, setSeeing] = useState<Seeing>('loading')
  const [trouble, setTrouble] = useState<CameraTrouble>()
  const [cameras, setCameras] = useState<CameraChoice[]>([])

  useEffect(() => {
    let over = false
    const refresh = () => void listCameras().then((found) => over || setCameras(found))
    const close = openMirror({
      deviceId,
      sights,
      onSeeing: setSeeing,
      onTrouble: setTrouble,
      onPicture: (next) => {
        setStream(next)
        setTrouble(undefined)
        refresh()
      },
    })
    navigator.mediaDevices.addEventListener('devicechange', refresh)
    return () => {
      over = true
      close()
      navigator.mediaDevices.removeEventListener('devicechange', refresh)
      setStream(undefined)
      setSeeing('loading')
    }
  }, [deviceId, sights])

  return { sights, stream, seeing, trouble, cameras }
}
