// Somebody signs to you: they stand on the page, cut out, with the words under them. What it's about can be anything with words in it.
import { linkName } from '@kakite/core/link/message'
import { looksEnglish } from '@kakite/core/signing/shorter'
import { type OpenSigner } from '@kakite/core/signing/signer'
import { partsOf, secondsFor } from '@kakite/core/signing/to-sign'
import { Captions, CaptionsOff, Send } from 'lucide-react'
import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'
import { type Link, type Shown, type Signs } from '../engine/signer.ts'
import { useEnter } from '../frame/enter.tsx'
import { LinkSheet } from '../frame/link-sheet.tsx'
import { Marked } from '../parts/marked.tsx'
import { useMe, useWays } from '../use/me.ts'
import { useEngine } from '../use/provider.tsx'
import { Stand } from './stand.tsx'

/** Nobody asked for it, so it doesn't stay for longer than they need to say "again". */
const LEAVES_AFTER_MS = 8_000
/** What it says still stands there, with what can be pressed. So they go sooner. */
const OWN_LEAVES_AFTER_MS = 2_500

/* ---------- they stand there ---------- */

type Next = {
  /** It says what they mean, so it may go. What's sent is what was signed, or nothing. */ send: (
    words: string,
    id: string | undefined,
  ) => void
  /** It doesn't. */ change: () => void
  review: (job: string) => void
  keyboard?: (editing: boolean) => void
}
export function TheSigner({
  signs: { shown, close, signTo, askLink, makeLink, noLink },
  send,
  change,
  review,
  keyboard,
}: { signs: Signs } & Next) {
  if (!shown) return null
  const { link } = shown
  if (link?.address)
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
  const { of, mine } = shown,
    leaves = (then: () => void) => () => {
      close()
      then()
    }
  const all = {
    again: () => void signTo(of, { whole: shown.is === 'all', mine }),
    all: () => void signTo(of, { whole: true, mine }),
    close,
    send: leaves(() => send(of, mine?.id)),
    change: leaves(change),
    askLink,
    noLink,
    makeLink: (withAll: boolean) => void makeLink(withAll),
  }
  return shown.signer ? (
    <Standing key={shown.id} {...shown} {...all} signer={shown.signer} />
  ) : (
    <Coming key={shown.id} {...shown} {...all} />
  )
}
type Does = {
  again: () => void
  all: () => void
  close: () => void
  send: () => void
  change: () => void
  askLink: () => void
  makeLink: (withAll: boolean) => void
  noLink: () => void
}

/** It's being made short, or it can't be. */
function Coming({ of, fault, again, close }: Shown & Does) {
  const enter = useEnter(),
    isGuest = fault?.code === 'sign-in-first'
  return (
    <Stand
      close={close}
      isComing={!fault}
      says={
        <>
          <p role="status">
            {!fault ? (
              <>
                <span className="spinner" aria-hidden /> Making it short
              </>
            ) : isGuest ? (
              fault.says
            ) : (
              <>
                I can’t read this language right now.<small>{fault.says}</small>
              </>
            )}
          </p>
          {isGuest && (
            <div className="gap">
              <button type="button" className="dark white" onClick={() => enter()}>
                Sign in
              </button>
            </div>
          )}
          {fault?.again && (
            <div className="gap">
              <button type="button" className="dark white" onClick={again}>
                Try again
              </button>
            </div>
          )}
          {!fault && (
            <small className="of" dir="auto">
              {of.slice(0, 160)}
            </small>
          )}
        </>
      }
    />
  )
}

const about = (seconds: number) =>
  seconds < 55 ? `${Math.max(5, Math.round(seconds / 5) * 5)} s` : `${Math.round(seconds / 60)} min`

function Standing({
  signer,
  of,
  is,
  says,
  byItself,
  mine,
  isOwn,
  link,
  all,
  close,
  send,
  change,
  askLink,
  makeLink,
  noLink,
}: Shown & Does & { signer: OpenSigner }) {
  const now = useSyncExternalStore(signer.listen, () => signer.now),
    { phase, at, slower, isThere, fault } = now,
    { parts } = signer
  const engine = useEngine(),
    { beside, answers } = useWays()
  const leaves = useEffectEvent(close),
    isWritten = phase === 'words',
    isLeaving = byItself && !link && (phase === 'done' || (isWritten && !fault?.again)),
    gone = useEffectEvent(() => {
      close()
      isOwn?.lost()
    }),
    isLost = Boolean(isOwn) && isWritten
  useEffect(() => {
    if (isLost) gone()
  }, [isLost])
  useEffect(() => {
    if (!isLeaving) return
    const over = setTimeout(leaves, isOwn ? OWN_LEAVES_AFTER_MS : LEAVES_AFTER_MS)
    return () => clearTimeout(over)
  }, [isLeaving, isOwn])

  // Nobody comes, so what it's about stands in the shape again, whole. In another language it's only here.
  const part = parts[at],
    isThereToo = byItself && looksEnglish(of),
    rest = is === 'short' ? secondsFor(partsOf(of)) : 0
  const slow = (to: boolean) => {
    signer.slower(to)
    if (phase === 'done') signer.again()
    if (phase === 'waiting') signer.goOn()
  }
  return (
    <Stand
      close={close}
      isComing={!isWritten}
      isThere={isThere && !isWritten}
      isAlone={byItself && answers === 'signs' && !isWritten}
      signer={signer}
      says={
        link ? (
          <Links link={link} hasMore={is === 'short'} make={makeLink} not={noLink} />
        ) : (
          <>
            {says && at === 0 && <small>{says}</small>}
            {mine?.to && phase !== 'done' && <small>{mine.to} gets:</small>}
            {mine?.sends && phase === 'done' && <small>Is this what you mean?</small>}
            {isWritten ? (
              isThereToo ? (
                <small role="status">{fault?.says}</small>
              ) : (
                <p role="status" className="all" dir="auto">
                  {parts.map((one) => one.says).join(' ')}
                  <small>{fault?.says}</small>
                </p>
              )
            ) : (
              (beside || !isThere) &&
              part && (
                <p dir="auto">
                  <Marked words={part.says} />
                </p>
              )
            )}
            {!isWritten && !isThere && (
              <small role="status">{phase === 'waiting' ? 'It waits for you' : 'The signer is coming'}</small>
            )}
            {!isWritten && isThere && phase === 'coming' && <small role="status">The next one is coming</small>}
            <div className="gap">
              {isWritten ? (
                fault?.again && (
                  <button type="button" className="dark white" onClick={signer.tryAgain}>
                    Try again
                  </button>
                )
              ) : (
                <>
                  {phase === 'done' && mine?.sends && (
                    <button type="button" className="dark white" onClick={send}>
                      <Send size={16} aria-hidden />
                      Send
                    </button>
                  )}
                  {phase === 'done' ? (
                    <button type="button" className={mine?.sends ? 'dark' : 'dark white'} onClick={signer.again}>
                      Again
                    </button>
                  ) : phase === 'waiting' ? (
                    <button type="button" className="dark white" onClick={signer.goOn}>
                      Go on
                    </button>
                  ) : (
                    isThere && (
                      <button type="button" className="dark" onClick={signer.wait}>
                        Wait
                      </button>
                    )
                  )}
                  {isThere && parts.length > 1 && (
                    <button type="button" className="dark" onClick={signer.back}>
                      Back
                    </button>
                  )}
                  {isThere && (
                    <button type="button" className="dark" onClick={() => slow(!slower)}>
                      {slower ? 'Usual speed' : 'Slower'}
                    </button>
                  )}
                  {is === 'short' && (
                    <button type="button" className="dark" onClick={all}>
                      All of it, {about(rest)}
                    </button>
                  )}
                  {phase === 'done' && mine?.sends && !mine.isFixed && (
                    <button type="button" className="dark" onClick={change}>
                      Change it
                    </button>
                  )}
                  {phase === 'done' && !mine?.sends && !isOwn && (
                    <button type="button" className="dark" onClick={() => askLink()}>
                      Send it signed
                    </button>
                  )}
                  {isThere && (
                    <button
                      type="button"
                      className="captions"
                      aria-label={beside ? 'Hide the words' : 'Show the words'}
                      title={beside ? 'Hide the words' : 'Show the words'}
                      onClick={() => void engine.me.setWays({ beside: !beside }).catch(() => {})}
                    >
                      {beside ? <Captions size={20} aria-hidden /> : <CaptionsOff size={20} aria-hidden />}
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        )
      }
    />
  )
}

/** A link for somebody else who signs. Nothing is made before they say so, and it says what's in it. */
function Links({
  link: { is, to, fault, isRereading },
  hasMore,
  make,
  not,
}: {
  link: Link
  hasMore: boolean
  make: (withAll: boolean) => void
  not: () => void
}) {
  const person = useMe().data?.person,
    enter = useEnter(),
    from = linkName('letter', person?.name)
  if (!person || person.guest)
    return (
      <>
        <p>Sign in first. Then I can say who it’s from, and you can take it back.</p>
        <div className="gap">
          <button type="button" className="dark white" onClick={() => enter()}>
            Sign in
          </button>
          <button type="button" className="dark" onClick={not}>
            Not now
          </button>
        </div>
      </>
    )
  const isMaking = is === 'making'
  return (
    <>
      <p>
        I’ll make a link{to && ` for ${to}`}. Anybody who has it can watch this and read the words.
        <small>{from ? `It says it’s from ${from}. ` : ''}You can take it back in your Library.</small>
      </p>
      {fault ? (
        <small role="status">{fault.says}</small>
      ) : (
        isRereading && <small role="status">I’m making sure that was a yes. About 15 seconds.</small>
      )}
      <div className="gap">
        <button
          type="button"
          className="dark white"
          disabled={isMaking}
          aria-busy={isMaking || undefined}
          onClick={() => make(false)}
        >
          {isMaking && <span className="spinner" aria-hidden />}Make the link
        </button>
        {hasMore && !isMaking && (
          <button type="button" className="dark" onClick={() => make(true)}>
            With the whole text
          </button>
        )}
        {!isMaking && (
          <button type="button" className="dark" onClick={not}>
            Not now
          </button>
        )}
      </div>
    </>
  )
}
