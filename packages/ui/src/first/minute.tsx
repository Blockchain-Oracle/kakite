import { getHandFinder } from '@kakite/core/signing/hands'
import { Video } from 'lucide-react'
import { useEffect, useState } from 'react'
import { setCamera } from '../data/signing.ts'
import { device } from '../data/this-device.ts'
import { lookCloser, whichFrom } from '../data/which.ts'
import { useDeskDraft } from '../frame/desk.tsx'
import { useEnter } from '../frame/enter.tsx'
import { Capture } from './capture.tsx'
import { Disclosure, FixWords, TypeWords } from './give-words.tsx'
import { Faces } from './instruction.tsx'
import { rememberFinish, rememberVoice, useAdvance, useJourney, voiceForMe } from './journey.ts'
import { Lend } from './lend.tsx'
import { MacSetup } from './mac.tsx'
import { PracticeReply, TryAction } from './practice.tsx'
import { prompts, type Representative } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'
import { Suggestions } from './suggestions.tsx'

const readWordsMs = 3400

type Visit = { setup: boolean; exit: () => void; protect: () => void }
/** One page at a time, from "Please sign something" to the end. There are three ways through it: you sign, somebody signs for you, or you type. */
export function Minute({ exit, protect, setup }: Visit) {
  const { step, go, replace, back } = useJourney(exit, setup)
  const [words, say] = useState('')
  const [face, point] = useState(-1)
  const [signing, sign] = useState(false)
  const [represents, select] = useState(voiceForMe)
  const [pending, keep] = useState('')
  const [getMac, offerMac] = useState(false)
  const enter = useEnter()
  const draft = useDeskDraft()
  const mac = device().app === 'mac'
  useEffect(() => {
    if (!mac) void lookCloser(whichFrom(navigator.userAgent)).then((which) => offerMac(which === 'mac'))
  }, [mac])
  useEffect(() => {
    if (step === 'camera') void getHandFinder()
  }, [step])
  const finish = () => {
    if (pending) go('draft')
    else exit()
  }
  const afterDraft = () => {
    if (!mac && getMac) replace('apps')
    else exit()
  }
  const result = (text: string) => {
    say(text)
    if (step === 'capture') replace('words')
    else go('words')
  }
  const leaveCamera = () => {
    setCamera({ yes: false, waves: false })
    sign(false)
  }
  // Only one of the three ways at a time.
  const lend = (who: Representative | undefined) => {
    select(who)
    rememberVoice(who)
    if (who) sign(false)
  }
  const type = () => {
    leaveCamera()
    lend(undefined)
    replace('type')
  }
  const greeting = /\b(hello|hi|hey|good (morning|evening))\b/i.test(words)
  const practice = { back, signing, represents }
  useAdvance(step === 'words' ? readWordsMs : undefined, () => replace('answer'))
  const afterOffer = () => {
    if (mac) go('keys')
    else if (pending) go('draft')
    else if (getMac) go('apps')
    else exit()
  }
  switch (step) {
    case 'hello':
      return (
        <Stage
          words={prompts.hello}
          between={point}
          top={
            <div className="minor">
              <button className="fm-quiet" onClick={enter}>
                Sign in
              </button>
              <button className="fm-quiet" onClick={exit}>
                Skip
              </button>
            </div>
          }
        >
          <Actions>
            <button className="fm-go" onClick={() => go('camera')}>
              <Video aria-hidden />
              Use my camera
            </button>
            <button
              className="fm-or"
              onClick={() => {
                lend(undefined)
                go('type')
              }}
            >
              Type instead
            </button>
          </Actions>
          <button className="lendme" onClick={() => go('pick')}>
            <Faces active={face} />I don’t know sign language
          </button>
        </Stage>
      )
    case 'pick':
      return (
        <Stage
          page
          back={back}
          words={prompts.pick}
          ownsCamera
          actions={
            <Faces
              choose={(who) => {
                lend(who)
                go('lent')
              }}
            />
          }
        />
      )
    case 'lent':
      return (
        <Stage centre ownsCamera words="Look, up there.">
          <Lend
            who={represents!}
            says="hello"
            done={(text) => {
              say(text)
              replace('words')
            }}
          />
        </Stage>
      )
    case 'camera':
      return (
        <Stage words={prompts.camera} back={back}>
          <Disclosure />
          <Actions>
            <button
              className="fm-go"
              onClick={() => {
                setCamera({ yes: true })
                lend(undefined)
                sign(true)
                go('capture')
              }}
            >
              That’s fine
            </button>
            <button className="fm-or" onClick={type}>
              I’d rather type
            </button>
            <button className="fm-quiet" onClick={protect}>
              I’m younger than 13
            </button>
          </Actions>
        </Stage>
      )
    case 'capture':
      return (
        <Capture
          first
          back={() => {
            leaveCamera()
            back()
          }}
          type={type}
          result={result}
        />
      )
    case 'type':
      return (
        <Stage page words={prompts.type} back={back}>
          <TypeWords initial={words} accept={result} camera={() => go('camera')} />
        </Stage>
      )
    case 'words':
      return (
        <Stage mine words={words} back={back}>
          <Actions>
            <button className="fm-or" onClick={() => go('wrong')}>
              Not quite
            </button>
          </Actions>
        </Stage>
      )
    case 'wrong':
      return (
        <Stage
          page
          back={back}
          words={represents === 'two' ? 'Which word is wrong?' : prompts.wrong}
          represents={represents}
        >
          <FixWords
            initial={words}
            accept={(fixed) => {
              say(fixed)
              replace('answer')
            }}
            retry={() => replace(represents ? 'pick' : signing ? 'capture' : 'type')}
          />
        </Stage>
      )
    case 'answer':
      return (
        <Stage
          key="answer"
          words={greeting ? prompts.nice : prompts.got}
          represents={represents}
          once
          finish={() => replace('mail')}
        />
      )
    case 'mail':
      return <PracticeReply {...practice} next={() => go('help')} />
    case 'help':
      return <TryAction {...practice} next={() => go('offer')} later={keep} />
    case 'offer':
      return <Suggestions {...practice} next={afterOffer} />
    case 'keys':
    case 'may':
    case 'thanks':
    case 'here':
      return <MacSetup {...practice} step={step} words={words} next={go} replace={replace} finish={finish} />
    case 'draft':
      return (
        <Stage words="Keep this request?" back={back} represents={represents}>
          <p className="fm-yours">{pending}</p>
          <Actions>
            <button
              className="fm-go"
              onClick={() => {
                draft.change(pending)
                exit()
              }}
            >
              Open as a draft
            </button>
            <button className="fm-or" onClick={afterDraft}>
              Discard
            </button>
          </Actions>
        </Stage>
      )
    case 'apps':
      return (
        <Stage words={prompts.apps} back={back} represents={represents}>
          <Actions>
            <button
              className="fm-go"
              onClick={() => {
                rememberFinish()
                location.assign('/get')
              }}
            >
              Get the Mac app
            </button>
            <button className="fm-or" onClick={exit}>
              Not now
            </button>
          </Actions>
        </Stage>
      )
  }
}
