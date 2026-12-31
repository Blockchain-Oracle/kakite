import { LOCAL_PRACTICE, inLocalPractice, setLocalPractice } from '@kakite/core/signing/camera'
import { getHandFinder } from '@kakite/core/signing/hands'
import { Video } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { readLocal, writeLocal } from '../data/local.ts'
import { useMe } from '../data/me.ts'
import { setCamera } from '../data/signing.ts'
import { device } from '../data/this-device.ts'
import { lookCloser, whichFrom } from '../data/which.ts'
import { useDeskDraft } from '../frame/desk.tsx'
import { PracticeRings } from '../frame/timers.tsx'
import { useEnter } from '../frame/enter.tsx'
import { Capture } from './capture.tsx'
import { Disclosure, FixWords, TypeWords } from './give-words.tsx'
import { Faces } from './instruction.tsx'
import {
  firstVisit,
  hasFinished,
  resumeAt,
  rememberFinish,
  rememberVoice,
  usedBefore,
  useAdvance,
  useJourney,
  voiceForMe,
} from './journey.ts'
import { PracticeReply, Suggestions, TryAction } from './practice.tsx'
import { prompts } from './prompts.ts'
import { PreviewChoice, Represent } from './represent.tsx'
import { Actions, Stage } from './stage.tsx'
import { MacSetup } from './mac.tsx'

const readWordsMs = 3400

// Sign-in still belongs to the real account dialog. The normal camera, jobs,
// live shortcuts and overlay mount only after practice has released its inputs.
export function FirstVisit({ path, children }: { path: string; children: ReactNode }) {
  const { data } = useMe()
  const [ready, check] = useState(false)
  const [done, finish] = useState(false)
  const [setUpHere, setUp] = useState(false)
  const [child, protect] = useState(false)
  const draft = useDeskDraft()
  const account = data?.person && !data.person.guest
  const home = ['/', '/home', '/window.html'].includes(path)
  useEffect(() => {
    const sync = () => {
      finish(usedBefore())
      setUp(hasFinished())
      protect(inLocalPractice())
      check(true)
    }
    sync()
    const change = (e: StorageEvent) => {
      if (e.key === firstVisit || e.key === LOCAL_PRACTICE) sync()
    }
    window.addEventListener('storage', change)
    return () => window.removeEventListener('storage', change)
  }, [])
  const exit = () => {
    rememberFinish()
    setUp(true)
    finish(true)
  }
  useEffect(() => {
    if (child && draft.value) draft.change('')
  }, [child, draft])
  if (!ready) return <div className="kakite-desk first-minute" />
  if (child)
    return (
      <main className="kakite-desk first-minute">
        <LocalPractice
          changeUser={() => {
            setLocalPractice(false)
            writeLocal(resumeAt, 'hello')
            protect(false)
          }}
        />
      </main>
    )
  const newMac = account && device().app === 'mac' && !setUpHere
  if (!home || (!newMac && (done || account || (data?.person && !readLocal(resumeAt))))) return children
  return (
    <main className="kakite-desk first-minute">
      <PracticeRings />
      <Minute
        key={newMac ? 'setup' : 'practice'}
        setup={Boolean(newMac)}
        exit={exit}
        protect={() => {
          setCamera({ yes: false, waves: false })
          setLocalPractice(true)
          protect(true)
        }}
      />
    </main>
  )
}

function LocalPractice({ changeUser }: { changeUser: () => void }) {
  const [handoff, ask] = useState(false)
  const [text, say] = useState('')
  const [typing, type] = useState(false)
  if (handoff)
    return (
      <Stage words="Who’s here now?" back={() => ask(false)}>
        <Actions>
          <button className="fm-go" onClick={() => ask(false)}>
            Keep typing
          </button>
          <button className="fm-or" onClick={changeUser}>
            I’m another person, 13 or older
          </button>
        </Actions>
      </Stage>
    )
  if (!typing)
    return (
      <Stage words={prompts.young}>
        <p>When you’re 13, I can. Until then you can type here. Your words stay on this device.</p>
        <Actions>
          <button className="fm-go" onClick={() => type(true)}>
            Type
          </button>
          <button className="fm-quiet" onClick={() => ask(true)}>
            Someone else is using this device
          </button>
        </Actions>
      </Stage>
    )
  return text ? (
    <Stage mine words={text} back={() => say('')}>
      <Actions>
        <button className="fm-or" onClick={() => say('')}>
          Type again
        </button>
      </Actions>
    </Stage>
  ) : (
    <Stage page words={prompts.type} back={() => type(false)}>
      <TypeWords initial="" accept={say} />
    </Stage>
  )
}

function Minute({ exit, protect, setup }: { setup: boolean; exit: () => void; protect: () => void }) {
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
  const type = () => {
    leaveCamera()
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
            <button className="fm-or" onClick={() => go('type')}>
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
            <>
              <Faces
                choose={(who) => {
                  select(who)
                  rememberVoice(who)
                  sign(false)
                  go('preview')
                }}
              />
              <small className="film-status">Computer-generated signing · Not checked yet</small>
            </>
          }
        />
      )
    case 'preview':
      return <PreviewChoice who={represents!} next={() => replace('type')} back={back} />
    case 'represent':
      return <Represent who={represents!} words={words} next={() => replace('words')} back={back} />
    case 'camera':
      return (
        <Stage words={prompts.camera} back={back}>
          <Disclosure />
          <Actions>
            <button
              className="fm-go"
              onClick={() => {
                setCamera({ yes: true })
                sign(true)
                go('capture')
              }}
            >
              That’s fine
            </button>
            <button className="fm-or" onClick={() => go('type')}>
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
        <Stage page words={prompts.type} back={back} represents={represents}>
          <TypeWords
            initial={words}
            represent={!!represents}
            accept={(text) => {
              sign(false)
              if (represents) {
                say(text)
                go('represent')
              } else result(text)
            }}
            camera={() => go('camera')}
          />
        </Stage>
      )
    case 'words':
      return (
        <Stage mine words={words} back={back} top={signing && <div className="first-camera resting" />}>
          <Actions>
            <button className="fm-or" onClick={() => go('wrong')}>
              Not quite
            </button>
            <button className="fm-quiet" onClick={() => replace('answer')}>
              That’s right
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
            retry={() => replace(signing ? 'capture' : 'type')}
          />
        </Stage>
      )
    case 'answer':
      return (
        <Stage
          key="answer"
          words={greeting ? prompts.nice : prompts.got}
          back={back}
          represents={represents}
          once
          finish={() => replace('mail')}
        >
          <Actions>
            <button className="fm-quiet" onClick={() => replace('mail')}>
              Skip
            </button>
          </Actions>
        </Stage>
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
