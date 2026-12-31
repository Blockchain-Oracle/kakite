// A small window that stays in front of every other one, with whoever signs in it. So they stand beside the video, and not on another page.
import type { TalkNow } from '@kakite/core/talk/talk'
import { addressOf } from '@kakite/core/places'
import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { playAgain, readsPlayed, shareTab, stopPlayed, type Its } from '../data/played.ts'
import { usePlayed } from '../use/played.ts'
import { useSaysNow } from '../places/plays.tsx'
import { Button } from '../parts/button.tsx'
import { Loud } from './in-the-way.tsx'
import { Stands } from './talk-words.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useEngine } from '../use/provider.tsx'

/** So many of their sentences. The others are on the page. */
const LAST = 3

export function SmallWindow() {
  const { small, its, isPicking, trouble } = usePlayed()
  if (!small) return null
  return createPortal(
    <div className="small-window">
      {its ? <Signs its={its} /> : <Before isPicking={Boolean(isPicking)} hasTrouble={Boolean(trouble)} />}
    </div>,
    small.document.body,
  )
}

/** What has to be picked, or read in full, is on the page. */
const usePage = () => {
  const { go } = useWhere()
  return (what?: string) => {
    window.focus()
    go(addressOf('in-person', 'plays', ...(what ? [what] : [])))
  }
}

function Before({ isPicking, hasTrouble }: { isPicking: boolean; hasTrouble: boolean }) {
  const page = usePage()
  if (isPicking)
    return (
      <div className="small-says">
        <p>Pick the tab with your video</p>
        <small>Switch on “Also share tab audio”, or I can’t hear it.</small>
      </div>
    )
  return (
    <div className="small-says">
      <p>{hasTrouble ? 'I can’t hear your tab.' : 'One moment'}</p>
      {hasTrouble && (
        <div className="gap">
          <Button onClick={() => page()}>Show me why</Button>
        </div>
      )}
    </div>
  )
}

function Signs({ its }: { its: Its }) {
  const { talk, isRead, isOver } = its,
    now = useSyncExternalStore(
      talk.listen,
      () => talk.now,
      () => talk.now,
    ),
    page = usePage(),
    engine = useEngine(),
    says = useSaysNow(its, now, () => page('language'))
  return (
    <>
      {now.signer && !isRead && <Stands signer={now.signer} now={now} />}
      <Lines now={now} isRead={isRead} />
      {says && (
        <div className="small-notice" role="status">
          <p>{says.says}</p>
          {says.acts && (
            <div className="gap">
              {says.acts.map(([name, does], i) => (
                <Button key={name} look={i ? 'plain' : 'main'} onClick={does}>
                  {name}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
      <footer>
        <Loud talk={talk} isOn={!isOver} />
        {isOver ? (
          <>
            <Button onClick={playAgain}>Again</Button>
            <Button
              look="plain"
              onClick={() => {
                page()
                void shareTab(engine)
              }}
            >
              Another
            </Button>
          </>
        ) : (
          <Button look="plain" onClick={() => readsPlayed(!isRead)}>
            {isRead ? 'Sign it' : 'Only words'}
          </Button>
        )}
        <Button look="plain" onClick={stopPlayed}>
          {isOver ? 'Close' : 'Stop'}
        </Button>
      </footer>
    </>
  )
}

const Lines = ({ now: { lines, language }, isRead }: { now: TalkNow; isRead: boolean }) => (
  <div className="small-words" data-all={isRead ? '' : undefined} lang={language}>
    {lines.length ? (
      lines.slice(isRead ? -LAST * 2 : -LAST).map(({ id, words }) => (
        <p key={id} dir="auto">
          {words}
        </p>
      ))
    ) : (
      <p className="soft">Press play. As soon as somebody talks, I sign it.</p>
    )}
  </div>
)
