// It's for somebody, and it can't go out from here yet: the app isn't connected, or nobody can connect it. Your words are there already, with the one thing that helps.
import { isMail } from '@kakite/core/apps/app'
import { GET_IT } from '@kakite/core/device/mac-app'
import type { Job } from '@kakite/core/kept/job'
import { Trash2 } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { CONNECT } from '../frame/connect.tsx'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Go } from '../parts/which-window.tsx'
import { useMacWould } from '../use/mac-app.ts'

type Needs = NonNullable<Job['needs']>
/** One of their own begins like this, and has its page under Apps already. */
const OWN = /^own_/
/** Where its "Connect" goes. */
export const toConnect = ({ app, id }: Needs): ComponentProps<typeof Go>['to'] => [
  'apps',
  ...(OWN.test(app) && id ? [id] : [CONNECT, app]),
]
export const logoOf = ({ app }: Needs) => (OWN.test(app) ? undefined : app)

const whyNotYet = ({ id, app, name }: Needs) =>
  id ? `I was signed out of ${name}` : isMail(app) ? 'I can’t send email yet' : `I can’t write in ${name} yet`

type Its = {
  needs: Needs
  message: NonNullable<Needs['for']>
  busy: boolean
  drop: () => void
}
export const NotConnected = (its: Its) =>
  its.needs.byHand ? (
    <ByHand {...its} />
  ) : (
    // Without the app's picture: nothing goes through there yet.
    <Waits {...its} why={whyNotYet(its.needs)}>
      <Go className="btn" to={toConnect(its.needs)}>
        <AppMark small app={logoOf(its.needs)} name={its.needs.name} />
        {its.needs.id ? 'Sign in to' : 'Connect'} {its.needs.name}
      </Go>
    </Waits>
  )

/** They named an app nobody can connect. On a Mac's browser Kakite's own app is the way. Anywhere else they paste it. */
function ByHand(its: Its) {
  const macWould = useMacWould(),
    { name, app } = its.needs
  return (
    <Waits
      {...its}
      logo={app}
      why={macWould ? `${name} only works with Kakite on your Mac.` : `I copy it, and you paste it in ${name}.`}
    >
      {macWould && (
        <a className="btn" href={GET_IT} target="_blank" rel="noreferrer">
          Get Kakite for Mac
        </a>
      )}
      <Copy className={macWould ? 'btn plain' : 'btn'} words={its.message.words} isDrawn />
    </Waits>
  )
}

const Waits = ({
  message: { to, words },
  logo,
  why,
  busy,
  drop,
  children,
}: Its & { logo?: string; why: string; children: ReactNode }) => (
  <article className="letter approval not-connected" data-single>
    <div className="who">
      <PersonMark name={to} logo={logo} />
      <span>
        <b dir="auto">{to}</b>
        <small role="status">{why}</small>
      </span>
    </div>
    <div className="approval-copy">
      <p className="exact" dir="auto">
        {words}
      </p>
    </div>
    <div className="gap approval-actions">
      {children}
      <Button look="round" aria-label="Throw it away" title="Throw it away" disabled={busy} onClick={drop}>
        <Trash2 size={20} aria-hidden />
      </Button>
    </div>
  </article>
)
