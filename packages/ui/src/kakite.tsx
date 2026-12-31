'use client'
// Kakite, the same everywhere. The web, the Mac and the phone each say where you are and how to move.
import type { Place } from '@kakite/core/places'
import { useEffect, type ComponentType } from 'react'
import { useDoesHere } from './data/jobs.ts'
import { useFindsLost } from './data/kept-talks.ts'
import { useKeepUpToDate } from './data/live.ts'
import { useKeepPhone } from './data/phone.ts'
import { lesson } from './data/phrases.ts'
import { stopPlayed, usePlayed } from './data/played.ts'
import { FirstVisit } from './first/first-visit.tsx'
import { AtTheDoor } from './frame/at-the-door.tsx'
import { BigWords } from './frame/big.tsx'
import { useConnectedBack } from './frame/connect.tsx'
import { DeskDraft } from './frame/desk.tsx'
import { EnterAround } from './frame/enter.tsx'
import { Hears } from './frame/hears.tsx'
import { NeedsYou } from './frame/needs-you.tsx'
import { NoteAround } from './frame/note.tsx'
import { useSaysWhoThatWas, useTellsLine } from './frame/remembered.tsx'
import { Places } from './frame/places.tsx'
import { ShapeAround } from './frame/shape.tsx'
import { SmallWindow } from './frame/small-window.tsx'
import { Rings } from './frame/timers.tsx'
import { EngineProvider } from './use/provider.tsx'
import { useWhere, WindowProvider } from './parts/which-window.tsx'
import { Apps } from './places/apps.tsx'
import { Home } from './places/home.tsx'
import { WordsWait } from './places/kept-talk.tsx'
import { Library } from './places/library.tsx'
import { LinkTalk } from './places/link-talk.tsx'
import { You } from './places/you.tsx'
import { Talk } from './talk/page.tsx'
import { SmallTalk } from './talk/small.tsx'

const PLACES: Record<Place, { Page: ComponentType; title: string }> = {
  home: { Page: Home, title: 'Home' },
  'in-person': { Page: Talk, title: 'In person' },
  meetings: { Page: LinkTalk, title: 'Meetings' },
  library: { Page: Library, title: 'Library' },
  apps: { Page: Apps, title: 'Apps' },
  you: { Page: You, title: 'You' },
}

export function Kakite({ path, go }: { path: string; go: (path: string, replace?: boolean) => void }) {
  return (
    <EngineProvider>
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
    } = useWhere(),
    isPlays = place === 'in-person' && what === 'plays',
    isInFront = place === 'in-person' && what !== 'phrases' && !isPlays
  const { Page, title } = PLACES[place]
  useKeepUpToDate()
  useDoesHere()
  useSaysWhoThatWas(useTellsLine())
  useKeepPhone()
  useConnectedBack()
  useFindsLost()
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
      <Rings />
      <SmallWindow />
      <SmallTalk />
      <AtTheDoor />
      <WordsWait />
      <Hears />
      <BigWords />
      <NeedsYou title={title} />
    </div>
  )
}
