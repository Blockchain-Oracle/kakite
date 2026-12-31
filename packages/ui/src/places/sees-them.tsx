// Somebody on a link: their picture, and their sound if nobody else brings it.
import { useEffect, useRef } from 'react'

export function Sees({ stream, isOn, hears }: { stream: MediaStream; isOn: boolean; hears: boolean }) {
  const film = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (film.current) film.current.muted = !hears
  }, [hears])
  useEffect(() => {
    const it = film.current
    if (!it) return
    it.srcObject = stream
    void it.play().catch(() => {})
    return () => {
      it.srcObject = null
    }
  }, [stream])
  return <video ref={film} autoPlay playsInline muted hidden={!isOn} />
}
