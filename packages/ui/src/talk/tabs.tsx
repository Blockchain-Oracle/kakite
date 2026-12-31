// The ways to talk to somebody. Once a talk is on, only the talk is there.
import { Go } from '../parts/which-window.tsx'

export type Way = 'here' | 'link'
const WAYS: readonly { way: Way; says: string; to: Parameters<typeof Go>[0]['to'] }[] = [
  { way: 'here', says: 'Face to face', to: ['talk'] },
  { way: 'link', says: 'With a link', to: ['talk', 'link'] },
]
export const Tabs = ({ now }: { now: Way }) => (
  <nav className="talk-tabs" aria-label="How you talk">
    {WAYS.map(({ way, says, to }) => (
      <Go key={way} to={to} aria-current={way === now ? 'page' : undefined}>
        {says}
      </Go>
    ))}
  </nav>
)
