// They're back from an app's own page. Only who began it can finish it, so a link that somebody sent them connects nothing.
import { CAME_BACK_APP, type App } from '@kakite/core/apps'
import { asFault, Fault, type FaultCode } from '@kakite/core/faults'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { toApps, wentTo } from '../data/apps.ts'
import { useMe } from '../data/me.ts'
import { useThings } from '../data/things.ts'
import { CONNECT, nextAfter } from '../frame/connect.tsx'
import { PageHead } from '../frame/page-head.tsx'
import { useNote } from '../frame/note.tsx'
import { Own } from '../frame/signer.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Empty, Loading } from '../parts/empty.tsx'

const TO_WORK =
  'I’d like to use Kakite with this app. I sign, and it writes and does things for me. It sees only what I can see, and it sends only after I say yes.'

export function AppBack() {
  const client = useQueryClient(),
    { data: me, isPending } = useMe(),
    { jobs, apps, loading } = useThings(),
    { go } = useWhere(),
    tell = useNote()
  // The server draws this page first, and there's no address there.
  const [brought] = useState(() => (typeof location === 'undefined' ? '' : location.search.slice(1))),
    [went, setWent] = useState<FaultCode>(),
    [isAway, setIsAway] = useState(false),
    begun = useRef(false),
    done = useRef<(app: App) => void>(undefined)
  useEffect(() => {
    done.current = (app) => {
      tell({ words: `${app.name} is connected` })
      go(nextAfter(jobs, app))
    }
  })
  const person = me?.person,
    isReady = !isPending && (!person || !loading),
    why = went ?? (isReady && (!person || !brought) ? 'link-not-yours' : undefined)
  useEffect(() => {
    if (!isReady || begun.current) return
    begun.current = true
    // What it brought is good for one time only, and has no place in the address bar or its history.
    history.replaceState(null, '', location.pathname)
    if (!person || !brought) return
    void toApps(client, { do: 'came', brought }).then(
      ({ apps: [app] }) => {
        if (app) done.current?.(app)
      },
      (error) => setWent(asFault(error).code),
    )
  }, [isReady, person, brought, client])

  if (!why)
    return (
      <>
        <PageHead place="apps" name="Apps" />
        <Loading />
      </>
    )
  // It began in the app on this computer. This browser is only where they signed in.
  if (why === 'link-not-yours' && brought) {
    return (
      <Empty title={isAway ? 'Now look at Kakite.' : 'You’re back. Did you start this in the Kakite app?'}>
        {isAway
          ? 'You can close this page.'
          : 'Then open it, and it’s connected there. If you didn’t start it at all, just close this page. Nothing is connected.'}
        <p className="gap foot">
          <Button
            onClick={() => {
              location.href = `${CAME_BACK_APP}?${brought}`
              setIsAway(true)
            }}
          >
            {isAway ? 'Open it again' : 'Open Kakite'}
          </Button>
          <Go className="btn plain" to={['apps']}>
            Go to Apps here
          </Go>
        </p>
      </Empty>
    )
  }
  if (why === 'app-said-no') {
    const app = wentTo()
    return (
      <Empty title="It isn’t connected.">
        You said no there, or the page was closed. Nothing changed. Everything that doesn’t need that app still works.
        <p className="gap foot">
          <Go
            className="btn"
            to={['apps', ...(app ? (apps.some(({ id }) => id === app) ? [app] : [CONNECT, app]) : [])]}
          >
            Try again
          </Go>
          <Go className="btn plain" to={['apps']}>
            Not now
          </Go>
        </p>
        <h2 className="part">Does your work have to allow it?</h2>
        <p className="quote">{TO_WORK}</p>
        <p className="gap foot">
          <Copy className="btn plain" words={TO_WORK} />
        </p>
      </Empty>
    )
  }
  return (
    <Empty title={<Own>{new Fault(why).says}</Own>}>
      <p className="gap foot">
        <Go className="btn" to={['apps']}>
          Back to Apps
        </Go>
      </p>
    </Empty>
  )
}
