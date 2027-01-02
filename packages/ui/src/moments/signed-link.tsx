// “Send this signed to Sam.” Somebody else who signs gets a link, and sees what was just signed to you. Nothing is made before they say so, and it says what's in it.
import { linkName } from '@kakite/core/link/message'
import type { Link, Signs } from '../engine/signer.ts'
import { useEnter } from '../frame/enter.tsx'
import { LinkSheet } from '../frame/link-sheet.tsx'
import { useMe } from '../use/me.ts'
import { ToldCard } from './told-card.tsx'

export function SignedLink({
  signs: { shown, close, makeLink, noLink },
  review,
  keyboard,
}: {
  signs: Signs
  review: (job: string) => void
  /** In the Mac's black shape the window itself needs to take the keyboard. */ keyboard?: (editing: boolean) => void
}) {
  const link = shown?.link
  if (!link) return null
  if (!link.address)
    return <Asks link={link} hasMore={shown.is === 'short'} make={(withAll) => void makeLink(withAll)} not={noLink} />
  return (
    <LinkSheet
      kind="letter"
      address={link.address}
      keyboard={keyboard}
      close={noLink}
      made={{
        id: link.id,
        to: link.to,
        review: (id) => {
          close()
          review(id)
        },
      }}
    />
  )
}

function Asks({
  link: { is, to, fault, isRereading },
  hasMore,
  make,
  not,
}: {
  link: Link
  /** Only the short version was signed. */ hasMore: boolean
  make: (withAll: boolean) => void
  not: () => void
}) {
  const person = useMe().data?.person,
    enter = useEnter(),
    from = linkName('letter', person?.name),
    notNow = { says: 'Not now', does: not }
  if (!person || person.guest)
    return (
      <ToldCard
        title="Sign in first."
        small="Then I can say who it’s from, and you can take it back."
        answers={[{ says: 'Sign in', does: () => enter(), isMain: true }, notNow]}
        close={not}
      />
    )
  return (
    <ToldCard
      title={to ? `A link for ${to}?` : 'A link to this?'}
      small={`Anybody who has it can watch this and read the words.${from ? ` It says it’s from ${from}.` : ''} You can take it back in your Library.`}
      isBusy={is === 'making'}
      answers={[
        { says: 'Make the link', does: () => make(false), isMain: true },
        ...(hasMore ? [{ says: 'With the whole text', does: () => make(true) }] : []),
        notNow,
      ]}
      close={not}
    >
      {fault ? (
        <p role="status">{fault.says}</p>
      ) : (
        isRereading && <p role="status">I’m making sure that was a yes. About 15 seconds.</p>
      )}
    </ToldCard>
  )
}
