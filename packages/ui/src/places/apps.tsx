import { isOwn, needsThem, type App } from '@kakite/core/apps/app'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { nameOf } from '../use/apps.ts'
import { useThings } from '../use/things.ts'
import { AddOne, BY_ADDRESS, Connect, CONNECT } from '../frame/connect.tsx'
import { AppMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { Opens } from '../parts/opens.tsx'
import { Side } from '../parts/side.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'
import { AppBack } from './app-back.tsx'
import { AppRules } from './app-rules.tsx'
import { again, markOf, under, useOwnAgain } from './apps/about-app.tsx'
import { OneApp } from './apps/one-app.tsx'
import { AppExamples, AppShelf } from './directory.tsx'

export function Apps() {
  const {
      inside: [what, app],
      go,
    } = useWhere(),
    { apps, loading } = useThings()
  if (what === 'back') return <AppBack />
  const close = () => go('/apps', true),
    one = apps.find(({ id }) => id === what)
  if (!one && what && what !== CONNECT)
    return (
      <>
        <Back />
        {loading ? <Loading /> : <Empty title="This app isn’t connected any more." />}
      </>
    )
  return (
    <>
      <AppExamples>
        <Side
          is={one?.id}
          close={close}
          page={
            <div className="app-list-pane">
              <All apps={apps} />
            </div>
          }
        >
          {one && <OneApp key={one.id} app={one} section={app} close={close} />}
        </Side>
      </AppExamples>
      {what === CONNECT &&
        app &&
        (app === BY_ADDRESS ? <AddOne close={close} /> : <Connect key={app} app={app} close={close} />)}
    </>
  )
}

const Back = () => (
  <header className="head">
    <Go className="back" to={['apps']}>
      <ChevronLeft size={20} aria-hidden />
      Apps
    </Go>
  </header>
)

function All({ apps }: { apps: App[] }) {
  const { loading, fault, stale, retry } = useThings()
  const broken = apps.filter(needsThem),
    off = apps.filter(({ stands }) => stands === 'off')
  if (fault)
    return (
      <Empty title="I couldn’t load your apps.">
        <button className="btn" onClick={() => void retry()}>
          Try again
        </button>
      </Empty>
    )
  return (
    <div className="app-room">
      <h1 className="sr">Apps</h1>
      {stale && (
        <p role="status">
          These are your last saved connections. <button onClick={() => void retry()}>Try again</button>
        </p>
      )}
      <AppShelf apps={apps} stale={stale} loading={loading}>
        {broken.length > 0 && (
          <div className="list">
            {broken.map((app) => (
              <Broke key={app.id} app={app} />
            ))}
          </div>
        )}
      </AppShelf>
      {off.length > 0 && (
        <>
          <h2 className="part">Not connected any more</h2>
          <div className="list">
            {off.map((app) => (
              <Line key={app.id} app={app} />
            ))}
          </div>
        </>
      )}
      {apps.length > off.length && (
        <div className="all-permissions">
          <Opens rows={[{ id: 'all', says: 'What I may do in every app', inside: <AppRules /> }]} />
        </div>
      )}
    </div>
  )
}

const Line = ({ app }: { app: App }) => (
  <Go className="item" to={['apps', app.id]}>
    <AppMark app={markOf(app)} name={app.name} />
    <span>
      <b>{app.name}</b>
      <small className="one-line">{under(app)}</small>
    </span>
    <ChevronRight size={20} aria-hidden />
  </Go>
)
const Broke = ({ app }: { app: App }) => (
  <div className="item broke">
    <AppMark app={markOf(app)} name={app.name} />
    <span>
      <b>{nameOf(app)}</b>
      <small>{under(app)}</small>
    </span>
    <span className="end">
      {isOwn(app) ? (
        <SignInAgain app={app} />
      ) : (
        <Go className="btn" to={['apps', ...again(app)]}>
          Sign in again
        </Go>
      )}
    </span>
  </div>
)

/** An app they added has no sheet of its own: its page is all there is to it. */
function SignInAgain({ app }: { app: App }) {
  const { goes, busy } = useOwnAgain(app)
  return (
    <Button busy={busy} onClick={goes}>
      Sign in again
    </Button>
  )
}
