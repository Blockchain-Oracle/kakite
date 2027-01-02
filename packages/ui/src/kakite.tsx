'use client'
// Kakite, the same everywhere. The web, the Mac and the phone each say where you are and how to move.
import type { Place } from '@kakite/core/places'
import { useEffect, type ComponentType } from 'react'
import { KeepsGoing } from './use/keeps-going.ts'
import type { Engine } from './engine/engine.ts'
import { useKeepPhone } from './use/phone-camera.ts'
import { lesson } from './use/phrases.ts'
import { stopPlayed } from './data/played.ts'
import { usePlayed } from './use/played.ts'
import { FirstVisit } from './first/first-visit.tsx'
import { AtTheDoor } from './frame/at-the-door.tsx'
import { BigWords } from './frame/big.tsx'
import { useConnectedBack } from './frame/connect.tsx'
import { DeskDraft, useDesk, useDeskDraft } from './frame/desk.tsx'
import { EnterAround } from './frame/enter.tsx'
import { Hears } from './frame/hears.tsx'
import { NeedsYou } from './frame/needs-you.tsx'
import { NoteAround } from './frame/note.tsx'
import { useSaysWhoThatWas, useTellsLine } from './moments/remembered.tsx'
import { Places } from './frame/places.tsx'
import { useShape } from './frame/shape-context.ts'
import { ShapeAround } from './frame/shape.tsx'
import { SmallWindow } from './frame/small-window.tsx'
import { CameAgain } from './moments/again.tsx'
import { NobodyAnswered } from './moments/remind-them.tsx'
import { EverybodyAnswered } from './moments/they-answered.tsx'
import { SomebodyWrote } from './moments/somebody-wrote.tsx'
import { TimeIsUpHere } from './moments/due.tsx'
import { EngineProvider, useEngine } from './use/provider.tsx'
import { useWhere, WindowProvider } from './parts/which-window.tsx'
import { Apps } from './places/apps.tsx'
import { Home } from './places/home/home.tsx'
import { WordsWait } from './places/kept-talk.tsx'
import { Library } from './places/library/library.tsx'
import { LinkTalk } from './places/link-talk.tsx'
import { You } from './places/you.tsx'
import { InPerson } from './places/in-person/in-person.tsx'
import { TalkHangs } from './stage/hangs.tsx'

const PLACES: Record<Place, { Page: ComponentType; title: string }> = {
  home: { Page: Home, title: 'Home' },
  'in-person': { Page: InPerson, title: 'In person' },
  meetings: { Page: LinkTalk, title: 'Meetings' },
  library: { Page: Library, title: 'Library' },
  apps: { Page: Apps, title: 'Apps' },
  you: { Page: You, title: 'You' },
}

type Where = { path: string; go: (path: string, replace?: boolean) => void }
/** `engine`: another page holds it already, and this one only shows it. */
export function Kakite({ path, go, engine }: Where & { engine?: Engine }) {
  return (
    <EngineProvider {...(engine && { engine })}>
      {!engine && <KeepsGoing />}
      <WindowProvider path={path} go={go}>
        <NoteAround>
          <EnterAround>
            <DeskDraft>
              <FirstVisit path={path}>
                <ShapeAround path={path}>
                  <Here />
                </ShapeAround>
              </FirstVisit>
            </DeskDraft>
          </EnterAround>
        </NoteAround>
      </WindowProvider>
    </EngineProvider>
  )
}

function Here() {
  const {
      place,
      inside: [what],
      go,
    } = useWhere(),
    { deeds } = useEngine(),
    isPlays = place === 'in-person' && what === 'plays',
    isInFront = place === 'in-person' && what !== 'phrases' && !isPlays
  const { Page, title } = PLACES[place]
  useSaysWhoThatWas(useTellsLine())
  useKeepPhone()
  useConnectedBack()
  useEffect(() => deeds.goesBy(go), [deeds, go])
  // Somebody was being shown a sign. In another place nobody is in front of you any more, and over a link their hands would speak.
  useEffect(() => {
    if (!isInFront) lesson.set(undefined)
  }, [isInFront])
  // What nobody can see being signed is over. A tab has its small window, and goes on beside anything.
  const { its, comes, small } = usePlayed(),
    isUnseen = !isPlays && Boolean(comes ?? its) && !(its?.from === 'tab' && small)
  useEffect(() => {
    if (isUnseen) stopPlayed()
  }, [isUnseen])
  return (
    <div className="kakite kakite-desk">
      <Places />
      <main key={place} tabIndex={-1}>
        <Page />
      </main>
      <TimeIsUpHere />
      <CameAgainHere />
      <SmallWindow />
      <TalkHangs />
      <AtTheDoor />
      <WordsWait />
      <Hears />
      <BigWords />
      <NeedsYou title={title} />
    </div>
  )
}

/** On a page it comes where the answers stand, and never over something they're writing or reading. */
function CameAgainHere() {
  const { say } = useShape(),
    { onPaper, active, continuingDraft } = useDesk(),
    { value, letter } = useDeskDraft()
  const isBusy = Boolean(onPaper || active || continuingDraft || value.trim() || letter),
    close = () => say(null)
  return (
    <>
      <CameAgain isBusy={isBusy} close={close} />
      <SomebodyWrote isBusy={isBusy} close={close} />
      <NobodyAnswered isBusy={isBusy} close={close} />
      <EverybodyAnswered isBusy={isBusy} close={close} />
    </>
  )
}
