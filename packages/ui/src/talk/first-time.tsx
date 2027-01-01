// Before the first talk: what hears them, what's remembered, and where it isn't allowed. Nobody listens until they press Start.
import { makerHere } from '@kakite/core/hearing/ear'
import { device } from '../engine/device.ts'
import { useWhere } from '../parts/which-window.tsx'
import { Button } from '../parts/button.tsx'
import { CloseIt, Window } from '../parts/window.tsx'
import { useEngine } from '../use/provider.tsx'

const HEARS = () =>
  device().ear
    ? ['I hear English on this Mac.', 'The sound stays here. Only the words go out, so somebody can sign them.']
    : [`Your browser’s maker hears the words.`, `Here that’s ${makerHere()}. It writes them down, and I read them.`]
export function FirstTime() {
  const engine = useEngine()
  const { go } = useWhere()
  return (
    <Window title="Before your first conversation" open close={() => go('/')}>
      {[
        HEARS(),
        ['Another language goes to OpenAI.', 'Only the sound of that sentence, and they don’t keep it.'],
        ['Voices are told apart only on this computer.', 'They’re forgotten when the conversation ends.'],
        ['Not for the police, and not in an emergency.', 'I may not speak for you there.'],
      ].map(([what, more]) => (
        <p key={what}>
          <b>{what}</b> {more}
        </p>
      ))}
      <div className="end">
        <Button onClick={() => engine.room.remember({ knows: true })}>Start</Button>
        <CloseIt says="Not now" />
      </div>
    </Window>
  )
}
