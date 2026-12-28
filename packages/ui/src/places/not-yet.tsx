// The places and settings that aren't built yet. They open, and they say so.
import { useAsk } from '../frame/shape.tsx'
import { Empty } from '../parts/empty.tsx'

const NOT_YET = 'Not built yet'
export const NotYet = ({ what }: { what: string }) => <Empty title={NOT_YET}>{what}</Empty>

export function Talk() {
  useAsk({ says: 'Sign or type anything' })
  return <><header className="head"><h1>Talk</h1></header><NotYet what="You sign, and they hear it. They talk, and you see it signed." /></>
}

export function Apps() {
  useAsk({ says: 'Sign or type anything' })
  return <><header className="head"><h1>Apps</h1></header><NotYet what="Your apps go here, so I can do things in them for you." /></>
}
