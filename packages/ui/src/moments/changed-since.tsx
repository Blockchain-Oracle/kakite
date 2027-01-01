// "It was changed since. Take it out anyway?" They pressed Undo, and the thing lies in its app in another way than Kakite left it. Both stand there, and only their own yes takes it out.
import { anyway, asksAnyway, bothOf, LEAVE_IT, type Since } from '@kakite/core/kept/changed-since'
import { AppMark } from '../parts/app-mark.tsx'
import { DayLeaf } from '../parts/day-leaf.tsx'
import { Thing } from '../parts/thing.tsx'
import { ToldCard } from './told-card.tsx'
import type { Does } from './use-job.ts'

export function ChangedSince({ since, does, done }: { since: Since; does: Does; done: () => void }) {
  const { app, logo } = since,
    leave = () => {
      void does.say(LEAVE_IT)
      done()
    }
  return (
    <ToldCard
      is="both"
      title={asksAnyway(since)}
      isBusy={does.busy}
      close={leave}
      answers={[
        { says: LEAVE_IT, does: leave, isMain: true },
        { says: anyway(since), does: () => void does.say(anyway(since)), isFinal: true },
      ]}
    >
      {bothOf(since).map(({ says, small, when }) => (
        <Thing
          key={small}
          picture={
            when ? (
              <>
                <DayLeaf when={when} />
                <AppMark small app={logo} name={app} />
              </>
            ) : (
              <AppMark app={logo} name={app} />
            )
          }
          says={says}
          small={small}
        />
      ))}
    </ToldCard>
  )
}
