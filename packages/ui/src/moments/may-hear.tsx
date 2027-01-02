// "Can I use your microphone?" It stands there once for each person, before the first conversation: who hears the sound, where the words go, and where it isn't allowed. The computer's own question comes by itself over it, so nobody has to say yes twice.
import { makerHere } from '@kakite/core/hearing/ear'
import { askToHear } from '@kakite/core/hearing/mic'
import { User, X } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { device } from '../engine/device.ts'
import { Button } from '../parts/button.tsx'
import { Window } from '../parts/window.tsx'
import { useAllowed } from '../use/allowed.ts'

/** Time to read what it's for, before the computer asks. */
const READS_MS = 1_700
/** `may`: the computer said yes before. `asks`: nobody has asked yet. `no`: it heard a no, and doesn't ask again by itself. */
type Is = 'looks' | 'may' | 'asks' | 'no'

const HEARS = () =>
  device().ear
    ? {
        who: 'Your Mac hears them.',
        more: 'The sound stays here. Only the words go to Sign-Speak, who sign them.',
      }
    : {
        who: 'Your browser hears them.',
        more: `That’s ${makerHere()}, with its own rules. It writes the words down, and Sign-Speak signs them.`,
      }

export function MayIHear({ yes, close }: { yes: () => void; close: () => void }) {
  const [is, setIs] = useState<Is>('looks'),
    [where, setWhere] = useState(false),
    hears = HEARS(),
    asks = useEffectEvent(() => void ask())
  async function ask() {
    const why = await askToHear()
    if (!why) yes()
    else setIs('no')
  }
  useEffect(() => {
    let isGone = false
    void stateNow().then((now) => !isGone && setIs(now))
    return () => {
      isGone = true
    }
  }, [])
  useEffect(() => {
    if (is !== 'asks') return
    const later = setTimeout(asks, READS_MS)
    return () => clearTimeout(later)
  }, [is])
  useAllowed(is === 'no', yes, 'microphone')
  const { openMicSwitch } = device()
  function turnsOn() {
    if (is === 'may') return yes()
    if (openMicSwitch) return openMicSwitch()
    // A browser that was told no only asks again when they've changed it beside the address.
    setWhere(true)
    void ask()
  }
  return (
    <Window title="Can I use your microphone?" open close={close}>
      <div className="may-hear">
        <WayOfSound />
        <div className="may-hear-says">
          <p>
            <b>{hears.who}</b> {hears.more}
          </p>
          <div>
            {(is === 'may' || is === 'no') && <Button onClick={turnsOn}>Turn it on</Button>}
            {where && <small role="status">Press the sign beside the address, at the top, and switch it on.</small>}
          </div>
          <p>
            <b>Other spoken languages go to OpenAI.</b> Only that sentence, and they don’t keep it.
          </p>
        </div>
        <small>With the police or in an emergency, you need a real interpreter.</small>
      </div>
      <button type="button" className="may-hear-not" aria-label="Not now" title="Not now" onClick={close}>
        <X size={20} aria-hidden />
      </button>
    </Window>
  )
}
const stateNow = async (): Promise<Is> => {
  const its = await navigator.permissions?.query({ name: 'microphone' as PermissionName }).catch(() => undefined)
  return its?.state === 'granted' ? 'may' : its?.state === 'denied' ? 'no' : 'asks'
}

/** From them to your computer, and from there to whoever signs. Another language takes the way over OpenAI. */
const WayOfSound = () => (
  <div className="way-of-sound" aria-hidden>
    <svg viewBox="0 0 800 252" preserveAspectRatio="none">
      <path d="M150 136H340M466 136H590" />
      <path d="M404 92V60M440 40Q560 50 596 116" />
      <path data-runs="" pathLength={1} d="M150 136H340M466 136H590" />
    </svg>
    <span className="way-them">
      <User size={34} strokeWidth={1.8} />
    </span>
    <span className="way-here" data-mac={device().ear ? '' : undefined}>
      <i />
    </span>
    <span className="way-other">
      <img src="/first/openai.svg" alt="" />
    </span>
    <img className="way-signer" src="/first/rest2.webp" alt="" />
  </div>
)
