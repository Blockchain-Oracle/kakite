// Nobody is here yet: the link, its square, and what's wrong with our own line.
import { introduction, linkMessage } from '@kakite/core/link/message'
import type { LinkNow } from '@kakite/core/link/host'
import { HERE_MARK } from '@kakite/core/link/says'
import { DoorOpen, MonitorSmartphone, WifiOff } from 'lucide-react'
import { useState } from 'react'
import type { InTheWay } from '../frame/in-the-way.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { LinkSheet } from '../frame/link-sheet.tsx'
import { SquareCode } from '../parts/square-code.tsx'

const shownAs = (address: string) => address.replace(/^https?:\/\//, '')
export function Invite({
  address,
  room,
  again,
  end,
}: {
  address: string
  room: LinkNow
  again?: () => void
  end?: () => void
}) {
  const [sharing, show] = useState(false),
    trouble = brokeOf(room, again)
  if (room.line === 'no') return <p role="status">{trouble?.says}</p>
  return (
    <div className="link-invite">
      <figure>
        <SquareCode of={`${address}${HERE_MARK}`} label="A square that a phone in the same room can read" />
        <figcaption>At one table? Everybody opens it on their own phone.</figcaption>
      </figure>
      <div>
        <h2>Send this to whoever you want to talk to.</h2>
        <p className="invitation">{introduction.talk}</p>
        <div className="invite-copy">
          <span className="address">{shownAs(address)}</span>
          <Copy className="btn plain" words={linkMessage('talk', introduction.talk, address)} />
          <Button onClick={() => show(true)}>Share</Button>
        </div>
        <p className="fine">
          <DoorOpen size={20} aria-hidden />
          Nobody comes in without you.
        </p>
        {sharing && <LinkSheet kind="talk" end={end} address={address} close={() => show(false)} />}
        {trouble && (
          <div className="talk-notice" role="status">
            <trouble.Icon size={22} aria-hidden />
            <p>{trouble.says}</p>
            {trouble.acts?.map(([name, does]) => (
              <Button key={name} onClick={does}>
                {name}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
/** What's wrong with our own line. */
export function brokeOf({ line, why }: LinkNow, again: () => void = () => {}): InTheWay | undefined {
  if (line === 'no')
    return { Icon: MonitorSmartphone, says: 'Somebody else is signed in now, so this isn’t your link.' }
  if (line !== 'lost') return undefined
  if (why && !why.again) return { Icon: WifiOff, says: why.says, acts: [['Try again', again]] }
  return {
    Icon: WifiOff,
    says: navigator.onLine ? 'The line dropped. I’m trying again.' : 'No internet. I’m trying again.',
  }
}
