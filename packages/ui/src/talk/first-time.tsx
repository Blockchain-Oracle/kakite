// Before the first talk: what hears them, what's remembered, and where it isn't allowed. Nobody listens until they press Start.
import { Dialog } from '@base-ui/react/dialog'
import { makerHere } from '@kakite/core/hearing/ear'
import { setTalks } from '../data/talk.ts'
import { device } from '../data/this-device.ts'
import { useWhere } from '../frame/where.tsx'
import { Button } from '../parts/button.tsx'

const HEARS = () =>
  device().app === 'web'
    ? [`Your browser’s maker hears the words.`, `Here that’s ${makerHere()}. It writes them down, and I read them.`]
    : ['I hear the words on this Mac.', 'The sound never leaves it. Only the words do, so somebody can sign them.']
export function FirstTime() {
  const { go } = useWhere()
  return (
    <Dialog.Root open onOpenChange={(open) => !open && go('/')}>
      <Dialog.Portal>
        <Dialog.Viewport className="talk-veil">
          <Dialog.Popup className="talk-window">
            <Dialog.Title>Before your first talk</Dialog.Title>
            {[
              HEARS(),
              ['Voices are told apart only on this computer.', 'They’re forgotten when the talk ends.'],
              ['Not for the police, and not in an emergency.', 'I may not speak for you there.'],
            ].map(([what, more]) => (
              <p key={what}>
                <b>{what}</b> {more}
              </p>
            ))}
            <div className="talk-window-end">
              <Button onClick={() => setTalks({ knows: true })}>Start</Button>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
