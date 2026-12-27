import { useCallback, useEffect, useRef, useState } from 'react'
import { FILMING, LONGEST_FILMING_S } from '@app/core/constants/videos'
import { CameraError, type CameraTrouble, type Picture, openCamera } from '@app/core/signing/camera'
import { startRecording } from '@app/core/signing/recording'

type Filming =
  | { step: 'off' | 'facts' | 'opening' | 'finishing' }
  | { step: 'trouble'; trouble: CameraTrouble }
  | { step: 'ready' | 'filming'; stream: MediaStream; endsAt?: number }

type Recorder = ReturnType<typeof startRecording>

/** Filming a video here. The camera is only on while you can see yourself. */
export function useFilming(onFilmed: (clip: Blob) => void, deviceId?: string) {
  const [now, setNow] = useState<Filming>({ step: 'off' })
  const picture = useRef<Picture>(null)
  const recorder = useRef<Recorder>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const letGo = useCallback(() => {
    clearTimeout(timer.current)
    void recorder.current?.stop()
    recorder.current = null
    picture.current?.close()
    picture.current = null
  }, [])
  useEffect(() => letGo, [letGo])

  const open = async () => {
    setNow({ step: 'opening' })
    try {
      const opened = await openCamera(deviceId, FILMING)
      picture.current?.close()
      picture.current = opened
      opened.track.addEventListener('ended', () => {
        if (picture.current !== opened) return
        if (recorder.current) void finish()
        else setNow({ step: 'trouble', trouble: 'camera-lost' })
      })
      setNow({ step: 'ready', stream: new MediaStream([opened.track]) })
    } catch (error) {
      setNow({ step: 'trouble', trouble: error instanceof CameraError ? error.trouble : 'camera-none' })
    }
  }
  const start = () => {
    if (now.step !== 'ready' || !picture.current) return
    recorder.current = startRecording(picture.current.track, FILMING.bitsPerSecond)
    setNow({ ...now, step: 'filming', endsAt: Date.now() + LONGEST_FILMING_S * 1_000 })
    timer.current = setTimeout(() => void finish(), LONGEST_FILMING_S * 1_000)
  }
  const finish = async () => {
    const running = recorder.current
    if (!running) return
    recorder.current = null
    setNow({ step: 'finishing' })
    const clip = await running.stop()
    letGo()
    setNow({ step: 'off' })
    if (clip) onFilmed(clip)
  }
  return {
    now,
    ask: (hasReadFacts: boolean) => (hasReadFacts ? void open() : setNow({ step: 'facts' })),
    open: (): void => void open(),
    start,
    finish: (): void => void finish(),
    cancel: () => {
      letGo()
      setNow({ step: 'off' })
    },
  }
}

export type FilmingNow = ReturnType<typeof useFilming>
