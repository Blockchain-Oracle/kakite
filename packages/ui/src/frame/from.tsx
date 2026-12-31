// Where an answer is from, right under it: the pages, their apps, what they gave along. Or that nobody looked it up, said just as plainly.
import { isQuestion, sourcesIn, soundsLikeAFact, type From, type Link } from '@kakite/core/jobs'
import { ChevronDown, ExternalLink, Eye, Globe } from 'lucide-react'
import { Fragment, useState } from 'react'
import { AppMark, AppName } from '../parts/app-mark.tsx'

/** So many by name. The rest are in there. */
const MOST_NAMED = 2
/** What pressing "Look it up" says to it. The same as signing that. */
const LOOK_IT_UP = 'Look it up'
const named = (from: From) => {
  const all = sourcesIn(from),
    more = all.length - MOST_NAMED
  return (
    <>
      From{' '}
      {all.slice(0, MOST_NAMED).map(({ words, app, logo, account }, i) => (
        <Fragment key={words}>
          {i > 0 && (more > 0 ? ', ' : ' and ')}
          {app ? (
            <>
              your <AppName name={app} logo={logo} />
              {account && (
                <>
                  {' '}
                  (<bdi>{account}</bdi>)
                </>
              )}
            </>
          ) : (
            <bdi>{words}</bdi>
          )}
        </Fragment>
      ))}
      {more > 0 && ` and ${more} more`}
    </>
  )
}

/** `isAsked`: they want to know, so it lies open. `ask`: says something to it, where that can still be done. */
export function WhereFrom({
  from,
  asked,
  says,
  isAsked = false,
  busy = false,
  ask,
}: {
  from: From | undefined
  asked: string
  says: string | undefined
  isAsked?: boolean
  busy?: boolean
  ask?: ((words: string) => void) | undefined
}) {
  const [isOpen, setIsOpen] = useState(isAsked)
  if (!from || !says) return null
  const { links, looked, isBefore } = from
  // "You're welcome" isn't from anywhere, and nobody wonders. A poem isn't either.
  if (!links.length && !looked.length)
    return isAsked || soundsLikeAFact(says) || isQuestion(asked) ? (
      <p className="from none">
        I didn’t look this up.
        {ask && (
          <button type="button" className="dark" disabled={busy} onClick={() => ask(LOOK_IT_UP)}>
            {LOOK_IT_UP}
          </button>
        )}
      </p>
    ) : null
  return (
    <div className="from">
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        <span>{isBefore ? 'I didn’t look again' : named(from)}</span>
        <ChevronDown size={18} aria-hidden />
      </button>
      {isOpen && isBefore && <p>Before, it was from these.</p>}
      {isOpen && (
        <ul>
          {links.map((link) => (
            <Page key={link.to} link={link} />
          ))}
          {looked.map(({ says: what, app, logo, account }) => (
            <li key={JSON.stringify([what, app, logo, account])}>
              {app ? (
                <AppMark app={logo} name={app} />
              ) : (
                <span className="mark">
                  <Eye size={18} aria-hidden />
                </span>
              )}
              <span>
                <b>{what}</b>
                {app && (
                  <small>
                    <bdi>{app}</bdi>
                    {account && (
                      <>
                        {' '}
                        · <bdi>{account}</bdi>
                      </>
                    )}
                  </small>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const Page = ({ link: { says: site, to, name } }: { link: Link }) => (
  <li>
    <a href={to} target="_blank" rel="noreferrer">
      <span className="mark">
        <Globe size={18} aria-hidden />
      </span>
      <span>
        <b dir="auto">{name ?? site}</b>
        {name && <small>{site}</small>}
      </span>
      <ExternalLink size={18} aria-label="Opens the page" />
    </a>
  </li>
)
