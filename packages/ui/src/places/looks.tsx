import { RotateCcw } from 'lucide-react'
import { RadioGroup } from 'radix-ui'
import { setLook, useLook } from '../data/look.ts'
import { USUAL_LOOK, type Look } from '../data/look-before.ts'
import { Button } from '../parts/button.tsx'
import { Choice, Setting, SwitchSetting } from '../parts/settings.tsx'

const THEMES: { theme: Look['theme']; name: string; drawn: string }[] = [
  { theme: 'light', name: 'Light', drawn: 'day' },
  { theme: 'dark', name: 'Dark', drawn: 'night' },
  { theme: 'device', name: 'Like the device', drawn: 'both' },
]
const LETTERS = [['normal', 'Normal'], ['bigger', 'Bigger']] as const

export function Looks() {
  const look = useLook()
  return (
    <>
      <RadioGroup.Root className="gap looks" aria-label="Light or dark" value={look.theme} onValueChange={(theme) => setLook({ theme: theme as Look['theme'] })}>
        {THEMES.map(({ theme, name, drawn }) => <RadioGroup.Item key={theme} className="look" value={theme}><i className={drawn} />{name}</RadioGroup.Item>)}
      </RadioGroup.Root>
      <Setting name="Letters"><Choice name="Letters" of={LETTERS} now={look.letters} change={(letters) => setLook({ letters })} /></Setting>
      <SwitchSetting name="Less movement" why="The signer still moves. Everything else stays still." on={look.still} change={(still) => setLook({ still })} />
      <p className="gap foot"><Button look="plain" onClick={() => setLook(USUAL_LOOK)}><RotateCcw size={19} aria-hidden />Back to how it was</Button></p>
    </>
  )
}
