import { RotateCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import { setLook } from '../engine/look.ts'
import { useLook } from '../use/look.ts'
import { USUAL_LOOK, type Look } from '../engine/before.ts'
import { Button } from '../parts/button.tsx'
import { Choice } from '../parts/pick.tsx'
import { Setting, SwitchSetting } from '../parts/switch.tsx'

const THEMES: [Look['theme'], ReactNode][] = [
  [
    'light',
    <>
      <i />
      Light
    </>,
  ],
  [
    'dark',
    <>
      <i className="night" />
      Dark
    </>,
  ],
  [
    'device',
    <>
      <i className="both" />
      Like the device
    </>,
  ],
]
const LETTERS = [
  ['normal', 'Normal'],
  ['bigger', 'Bigger'],
] as const

export function Looks() {
  const look = useLook()
  return (
    <>
      <Choice
        name="Light or dark"
        className="gap looks"
        item="look"
        of={THEMES}
        now={look.theme}
        change={(theme) => setLook({ theme })}
      />
      <Setting name="Letters">
        <Choice name="Letters" of={LETTERS} now={look.letters} change={(letters) => setLook({ letters })} />
      </Setting>
      <SwitchSetting
        name="Less movement"
        why="Things appear, and don’t slide."
        on={look.still}
        change={(still) => setLook({ still })}
      />
      <p className="gap foot">
        <Button look="plain" onClick={() => setLook(USUAL_LOOK)}>
          <RotateCcw size={19} aria-hidden />
          Back to how it was
        </Button>
      </p>
    </>
  )
}
