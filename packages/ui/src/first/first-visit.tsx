import { LOCAL_PRACTICE, inLocalPractice, setLocalPractice } from '@kakite/core/signing/camera'
import { useEffect, useState, type ReactNode } from 'react'
import { readLocal, writeLocal } from '../data/local.ts'
import { AT_NOTCH, takeFromNotch, yesAsked } from '../data/camera-yes.ts'
import { device } from '../data/this-device.ts'
import { useDeskDraft } from '../frame/desk.tsx'
import { PracticeRings } from '../frame/timers.tsx'
import { WithShapeAbove } from './above.tsx'
import { CameraYesOnce } from './camera-yes.tsx'
import { TypeWords } from './give-words.tsx'
import { firstVisit, hasFinished, resumeAt, rememberFinish, usedBefore } from './journey.ts'
import { Minute } from './minute.tsx'
import { prompts } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'
import { useMe } from '../use/me.ts'
import { useEngine } from '../use/provider.tsx'

// Sign-in still belongs to the real account dialog. The normal camera, jobs,
// live shortcuts and overlay mount only after practice has released its inputs.
export function FirstVisit({ path, children }: { path: string; children: ReactNode }) {
  const engine = useEngine()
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
    // The visit asked for the camera itself.
    takeFromNotch(engine)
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
  const younger = () => {
    engine.camera.change({ yes: false, waves: false })
    setLocalPractice(true)
    protect(true)
  }
  const newMac = account && device().app === 'mac' && !setUpHere
  if (!home || (!newMac && (done || account || (data?.person && !readLocal(resumeAt)))))
    return (
      <>
        {children}
        <FromNotch />
        <CameraYesOnce younger={younger} />
      </>
    )
  return (
    <main className="kakite-desk first-minute">
      <PracticeRings />
      <WithShapeAbove>
        <Minute key={newMac ? 'setup' : 'practice'} setup={Boolean(newMac)} exit={exit} protect={younger} />
      </WithShapeAbove>
    </main>
  )
}

/** They pressed their key in another app. After the yes this window steps aside, and their picture comes down over there. */
function FromNotch() {
  const engine = useEngine()
  useEffect(() => {
    const look = () => {
      if (!takeFromNotch(engine)) return
      yesAsked.set({ no: () => undefined, type: () => undefined, yes: () => device().signThere?.() })
    }
    const change = (e: StorageEvent) => {
      if (e.key === AT_NOTCH) look()
    }
    look()
    window.addEventListener('storage', change)
    return () => window.removeEventListener('storage', change)
  }, [engine])
  return null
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
