import { useEffect, useState } from 'react'

const list = async () => {
  const all = await navigator.mediaDevices.enumerateDevices().catch(() => [])
  // Without a name there's nothing to choose by. Browsers only give names once a microphone is allowed.
  return all.filter(({ kind, label }) => kind === 'audiooutput' && label).map(({ deviceId, label }) => ({ id: deviceId, name: label }))
}

/** Where a voice can come out. One of them may lead straight into the call's own microphone. */
export function useSpeakers(isWanted: boolean) {
  const [speakers, setSpeakers] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    if (!isWanted || !('setSinkId' in HTMLMediaElement.prototype)) return
    let over = false
    const refresh = () => void list().then((found) => over || setSpeakers(found))
    refresh()
    navigator.mediaDevices.addEventListener('devicechange', refresh)
    return () => {
      over = true
      navigator.mediaDevices.removeEventListener('devicechange', refresh)
    }
  }, [isWanted])
  return speakers
}
