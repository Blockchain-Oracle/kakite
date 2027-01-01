// What they asked for needs an app they haven't connected yet. One line, and the one button that helps.
import type { Offered } from '@kakite/core/apps/app'
import { AppMark } from '../parts/app-mark.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { Line } from './line.tsx'
import { toConnect } from './not-connected.tsx'

export function ToConnect({ says, app, done }: { says: string; app: Pick<Offered, 'app' | 'name'>; done: () => void }) {
  const { go } = useWhere()
  return (
    <Line
      says={says}
      stays="long"
      gone={done}
      acts={[
        {
          says: `Connect ${app.name}`,
          shows: (
            <>
              <AppMark small app={app.app} name={app.name} />
              Connect {app.name}
            </>
          ),
          isMain: true,
          does: () => {
            done()
            go(`/${toConnect(app).join('/')}`)
          },
        },
      ]}
    />
  )
}
