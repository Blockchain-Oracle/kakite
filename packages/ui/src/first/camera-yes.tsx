// The one place where somebody says yes to the camera. It's a moment of the first visit, and it comes back once for whoever got in without it.
import { Dialog } from '@base-ui/react/dialog'
import { setCamera } from '../data/signing.ts'
import { yesAsked } from '../data/camera-yes.ts'
import { prompts } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'

const SIGN_SPEAKS = 'https://www.sign-speak.com/legal/customer',
  OURS = 'https://getkakite.xyz/privacy'

type Answers = { yes: () => void; type: () => void; younger: () => void }

export const CameraYes = ({ back, yes, type, younger }: Answers & { back: () => void }) => (
  <Stage words={prompts.camera} back={back}>
    <WhereItGoes />
    <Actions>
      <button
        className="fm-go"
        onClick={() => {
          setCamera({ yes: true })
          yes()
        }}
      >
        I agree
      </button>
      <button className="fm-or" onClick={type}>
        I’d rather type
      </button>
      <button className="fm-quiet" onClick={younger}>
        I’m younger than 13
      </button>
    </Actions>
  </Stage>
)

const WhereItGoes = () => (
  <>
    <div className="fm-way run">
      <span className="fm-shot">
        <img src="/first/rest3.webp" alt="" />
      </span>
      <span className="fm-shot moves">
        <img src="/first/rest3.webp" alt="" />
      </span>
      <span className="word fm-yours" aria-hidden>
        Hello.
      </span>
      <span />
      <div>
        <b>Sign-Speak</b>reads your video. It may keep a copy, and learn from it.
      </div>
      <div>
        <b>OpenAI</b>gets the words. Never the video.
      </div>
    </div>
    <p>
      I keep no video, unless you save one. With “I agree” you also agree to{' '}
      <a href={SIGN_SPEAKS} target="_blank" rel="noreferrer">
        Sign-Speak’s terms
      </a>{' '}
      and{' '}
      <a href={OURS} target="_blank" rel="noreferrer">
        Kakite’s privacy page
      </a>
      .
    </p>
  </>
)

const close = (then?: () => void) => {
  yesAsked.set(undefined)
  then?.()
}
/** The same page over everything, for somebody who's in already. */
export function CameraYesOnce({ younger }: { younger: () => void }) {
  const asked = yesAsked.useNow()
  return (
    <Dialog.Root
      open={Boolean(asked)}
      onOpenChange={(now) => {
        if (!now) close(asked?.no)
      }}
    >
      <Dialog.Portal>
        <Dialog.Popup className="kakite-desk first-minute over-all" aria-label={prompts.camera}>
          <CameraYes
            back={() => close(asked?.no)}
            yes={() => close(asked?.yes)}
            type={() => close(asked?.type)}
            younger={() => close(younger)}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
