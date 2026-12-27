import { useState, useSyncExternalStore } from 'react'
import { type DeskNow, type VideoDesk, createVideoDesk } from '@app/core/videos/desk'
import { keptVideos, onVideosChange } from '@app/core/videos/store'
import { isKeeping } from './use-kept'
import { useStored } from './use-stored'

// One desk for the whole app: reading goes on while they're signing something else.
let desk: VideoDesk | undefined
const onTheServer: DeskNow = { step: 'empty', isGoing: false, isChecking: false, isWaiting: false, isKept: false }

export function useVideoDesk(base?: string) {
  const [mine] = useState(() => (desk ??= createVideoDesk({ base, mayKeep: isKeeping })))
  return [useSyncExternalStore(mine.listen, mine.get, () => onTheServer), mine] as const
}

/** The videos kept on this device. Nothing yet while they're being fetched. */
export const useKeptVideos = () => useStored(keptVideos, onVideosChange)
