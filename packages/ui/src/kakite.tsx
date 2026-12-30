'use client'
// Kakite, the same everywhere. The web, the Mac and the phone each say where you are and how to move.
import type { Place } from '@kakite/core/places'
import { useEffect, type ComponentType } from 'react'
import { useDoesHere } from './data/jobs.ts'
import { useFindsLost } from './data/kept-talks.ts'
import { useKeepUpToDate } from './data/live.ts'
import { useKeepPhone } from './data/phone.ts'
import { lesson } from './data/phrases.ts'
import { Data } from './data/provider.tsx'
import { FirstVisit } from './first/minute.tsx'
import { AtTheDoor } from './frame/at-the-door.tsx'
import { BigWords } from './frame/big.tsx'
import { useConnectedBack } from './frame/connect.tsx'
import { DeskDraft } from './frame/desk.tsx'
import { EnterAround } from './frame/enter.tsx'
import { Hears } from './frame/hears.tsx'
import { NeedsYou } from './frame/needs-you.tsx'
import { NoteAround } from './frame/note.tsx'
import { Places } from './frame/places.tsx'
import { ShapeAround } from './frame/shape.tsx'
import { Rings } from './frame/timers.tsx'
import { MovingContext, useWhere } from './frame/where.tsx'
import { Apps } from './places/apps.tsx'
import { Home } from './places/home.tsx'
import { WordsWait } from './places/kept-talk.tsx'
import { Library } from './places/library.tsx'
import { Talk } from './places/talk.tsx'
import { You } from './places/you.tsx'

const PLACES: Record<Place, { Page: ComponentType; title: string }> = {
  home: { Page: Home, title: 'Home' },
  talk: { Page: Talk, title: 'Talk' },
  library: { Page: Library, title: 'Library' },
  apps: { Page: Apps, title: 'Apps' },
  you: { Page: You, title: 'You' },
}

export function Kakite({ path, go }: { path: string; go: (path: string, replace?: boolean) => void }) {
  return (
    <Data>
      <MovingContext value={{ path, go }}>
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
      </MovingContext>
    </Data>
  )
}

function Here() {
  const { place, inside: [what] } = useWhere(), isInFront = place === 'talk' && what !== 'link' && what !== 'phrases'
  const { Page, title } = PLACES[place]
  useKeepUpToDate()
  useDoesHere()
  useKeepPhone()
  useConnectedBack()
  useFindsLost()
  // Somebody was being shown a sign. In another place nobody is in front of you any more, and over a link their hands would speak.
  useEffect(() => { if (!isInFront) lesson.set(undefined) }, [isInFront])
  return (
    <div className="kakite kakite-desk">
      <Places />
      <main key={place} tabIndex={-1}><Page /></main>
      <Rings />
      <AtTheDoor />
      <WordsWait />
      <Hears />
      <BigWords />
      <NeedsYou title={title} />
    </div>
  )
}
