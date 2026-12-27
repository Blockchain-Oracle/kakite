import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Language } from '@app/core/i18n'
import { macWords } from '@app/core/i18n/mac'
import { mineWords } from '@app/core/i18n/mine'
import { askMac } from '@app/core/mac/ask'
import type { Settings } from '@app/core/mac/contract'
import type { Way } from '@app/core/mine/contract'
import { useMine } from '../hooks/use-mine'
import { MineScreen } from '../mine/mine-screen'
import type { WayKeys } from '../mine/my-ways'
import { KeyRecorder } from './key-recorder'

/** A way that's gone gives its key back to the Mac. If they bring it back, so does its key. */
export function useWayKeys({ wayKeys }: Settings) {
  const { ways } = useMine()
  const gone = useRef<Record<string, string>>({})
  useEffect(() => {
    const isThere = (id: string) => ways.some((way) => way.id === id)
    const next = Object.entries(wayKeys).find(([id]) => !isThere(id))
    if (next) {
      const [way, keys] = next
      gone.current[way] = keys
      void askMac('changeWayKey', { way, keys: null })
      return
    }
    const back = Object.entries(gone.current).find(([id]) => isThere(id) && !wayKeys[id])
    if (!back) return
    const [way, keys] = back
    delete gone.current[way]
    void askMac('changeWayKey', { way, keys })
  }, [ways, wayKeys])
}

type KeyProps = { settings: Settings; language: Language }

function WayKey({ way: { id, name }, settings, language }: KeyProps & { way: Way }) {
  const { settings: words } = macWords(language)
  const { ways: said } = mineWords(language)
  const keys = settings.wayKeys[id]
  const change = (next: string | null) => askMac('changeWayKey', { way: id, keys: next })
  return (
    <span className="flex items-center">
      <KeyRecorder keys={keys} label={said.key(name)} empty={said.addKey} language={language} words={words} onPick={change} />
      {keys && (
        <button type="button" aria-label={said.removeKey(name)} title={said.removeKey(name)} onClick={() => void change(null)} className="grid size-11 cursor-pointer place-items-center rounded-full text-ink-quiet hover:bg-blush">
          <X aria-hidden className="size-4.5" />
        </button>
      )}
    </span>
  )
}
const keyFor = (props: KeyProps): WayKeys => (way) => <WayKey {...props} way={way} />

/** The shared page, where on a Mac each way to write can have its own key. */
export const MacMine = (props: KeyProps) => <MineScreen language={props.language} keys={keyFor(props)} />
