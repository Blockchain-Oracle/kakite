import { Dialog } from '@base-ui/react/dialog'
import { asFault } from '@kakite/core/faults'
import { newJob } from '@kakite/core/kept/job'
import { introduction, linkMessage, linkName, linkPreview, type LinkKind } from '@kakite/core/link/message'
import { MOST_WRITTEN } from '@kakite/core/deeds/pressing'
import { Hand, Link2, Share, X } from 'lucide-react'
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { hasShare, shareText } from '../engine/give-out.ts'
import { begin } from '../engine/jobs.ts'
import { useTakeBack, useWithdrawn } from '../use/links.ts'
import { useShape, type SignFor } from './shape-context.ts'
import { Face, previewFace } from '../parts/face.tsx'
import { typeHere, useComeBack } from '../parts/focus.ts'
import { useEngine } from '../use/provider.tsx'
import { useMe } from '../use/me.ts'

type Link = {
  kind: LinkKind
  end?: (() => void) | undefined
  address: string
  close: () => void
  /** Only the signer has a newly made link and an optional recipient from a request. */
  made?: { id: string; to?: string | undefined; review: (job: string) => void }
  /** In the Mac's black shape the window itself needs to take the keyboard. */
  keyboard?: ((editing: boolean) => void) | undefined
}

export function LinkSheet(props: Link) {
  const person = useMe().data?.person
  if (!person || (person.guest && props.kind === 'letter')) return null
  return <Message key={person.id + props.address} {...props} owner={person.id} name={person.guest ? '' : person.name} />
}

const prepare =
  'Prepare the message exactly as written for the named recipient. Show it to me for approval before sending.'

function Message({ address, kind, name, owner, made, keyboard, close, end }: Link & { name: string; owner: string }) {
  const engine = useEngine(),
    take = useTakeBack(),
    { editing, sign, signingEditor } = useShape()
  const field = useRef<HTMLTextAreaElement>(null),
    title = useRef<HTMLHeadingElement>(null)
  const focus = useComeBack(() => title.current)
  const [draft, write] = useState(introduction[kind]),
    [busy, wait] = useState(false)
  const [status, tell] = useState(''),
    [confirm, check] = useState(false),
    [taken, removed] = useState(false)
  const withdrawn = useWithdrawn(owner, made?.id),
    gone = taken || withdrawn
  const attempt = useRef<{ id: string; owner: string; words: string }>(undefined)
  const to = made?.to,
    preview = linkPreview(kind, name),
    words = linkMessage(kind, draft, address)
  const compact = Boolean(keyboard),
    signing = !compact && (kind === 'letter' || Boolean(end))
  const { letter, colour } = previewFace(linkName(kind, name) ?? '')
  const [manual, select] = useState(false)
  const edit = useCallback((value: string) => {
    write(value)
    tell('')
    check(false)
    select(false)
  }, [])
  const change = () => {
    keyboard?.(true)
    typeHere(field.current)
  }

  // A signed caption is text, even if it says "Send it". It can't approve a job.
  const caption = useMemo<SignFor>(
    () => ({
      says: 'Sign the introduction',
      typeInstead: () => field.current?.focus(),
      got: (said) => {
        if (field.current && !field.current.disabled && said.trim()) edit(said.trim())
      },
    }),
    [edit],
  )
  useEffect(() => {
    if (!signing || gone || !editing) return
    editing(caption)
    return () => editing(undefined)
  }, [caption, editing, signing, gone])
  useEffect(() => () => keyboard?.(false), [keyboard])
  const leave = useEffectEvent(() => {
    if (!busy) {
      if (confirm) check(false)
      else close()
    }
  })
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || signingEditor) return
      event.preventDefault()
      leave()
    }
    document.addEventListener('keydown', escape, true)
    return () => document.removeEventListener('keydown', escape, true)
  }, [signingEditor])

  const act = async (how: 'copy' | 'share' | 'review' | 'withdraw') => {
    if (busy) return
    const here = engine.me.whileHere(),
      current = () => here() && Boolean(field.current?.isConnected)
    select(false)
    write(draft.trim() || introduction[kind])
    wait(true)
    tell('')
    try {
      if (how === 'copy') {
        await navigator.clipboard.writeText(words)
        if (current()) tell('Copied. Paste the message and link into your chat.')
      } else if (how === 'share') {
        const result = await shareText(words)
        if (current() && result !== 'closed')
          tell(result === 'press' ? 'Press Share again.' : 'Check the app to see if it went through.')
      } else if (how === 'withdraw' && end) {
        end()
      } else if (how === 'withdraw' && made) {
        await take(made.id, owner)
        if (current()) removed(true)
      } else if (how === 'review' && made && to) {
        // A lost response gets the same job back. Never mix this with a selection,
        // the last answer or another pending action on the desk.
        if (attempt.current?.words !== words) attempt.current = { id: newJob(), owner, words }
        const id = await begin(engine, prepare, { picked: words, to }, attempt.current)
        if (current()) made.review(id)
      }
    } catch (error) {
      if (current() && how === 'copy') select(true)
      if (current())
        tell(
          how === 'copy'
            ? 'I couldn’t copy here. Select the message below to copy it yourself.'
            : how === 'share'
              ? 'I couldn’t open sharing. You can still copy it.'
              : asFault(error).says,
        )
    } finally {
      if (current()) wait(false)
    }
  }

  const content = (
    <>
      <header>
        {to ? <Face name={to} /> : <Link2 size={24} aria-hidden />}
        <h2 tabIndex={-1} ref={title} dir="auto">
          {to ?? (kind === 'talk' ? 'Invite somebody to talk' : 'Share your signed message')}
        </h2>
        <button type="button" aria-label="Close" disabled={busy} onClick={close}>
          <X size={21} aria-hidden />
        </button>
      </header>
      {gone ? (
        <p role="status">Taken back. The link opens nothing now.</p>
      ) : (
        <>
          <div className="link-content">
            <div className="link-preview">
              <div className="link-picture" aria-hidden>
                {letter ? <span style={{ background: colour }}>{letter}</span> : <Hand strokeWidth={2.2} />}
              </div>
              <div>
                <b dir="auto">{preview.title}</b>
                <small>{preview.description}</small>
              </div>
            </div>
            <textarea
              ref={field}
              aria-label="Introduction"
              dir="auto"
              value={draft}
              disabled={busy}
              maxLength={MOST_WRITTEN - address.length - 1}
              placeholder={introduction[kind]}
              onChange={(e) => edit(e.target.value)}
              onFocus={() => keyboard?.(true)}
              onBlur={() => {
                keyboard?.(false)
                write(draft.trim() || introduction[kind])
              }}
            />
          </div>
          {status && <p role="status">{status}</p>}
          {manual && (
            <textarea
              className="link-manual"
              aria-label="Message and link"
              value={words}
              readOnly
              onFocus={(e) => {
                keyboard?.(true)
                e.target.select()
              }}
              onBlur={() => keyboard?.(false)}
            />
          )}
          {confirm ? (
            <>
              <p>
                Close this link for everyone?{' '}
                {end ? 'You can make a new invitation.' : 'The message stays in the chat. You can’t undo this.'}
              </p>
              <footer>
                <button type="button" disabled={busy} onClick={() => check(false)}>
                  Keep it
                </button>
                <button type="button" disabled={busy} onClick={() => void act('withdraw')}>
                  Take it back
                </button>
              </footer>
            </>
          ) : (
            <footer>
              {to && (
                <button
                  type="button"
                  className={compact ? 'main' : ''}
                  disabled={busy}
                  onClick={() => void act('review')}
                >
                  Review send
                </button>
              )}
              <button
                type="button"
                className={compact && to ? '' : 'main'}
                disabled={busy}
                onClick={() => void act('copy')}
              >
                Copy it
              </button>
              <button type="button" disabled={busy} onClick={change}>
                Change it
              </button>
              {signing && (
                <button type="button" className="bare" disabled={busy} onClick={() => sign(caption)}>
                  <Hand size={19} aria-hidden />
                  Sign
                </button>
              )}
              {hasShare() && (
                <button type="button" className="bare" disabled={busy} onClick={() => void act('share')}>
                  <Share size={19} aria-hidden />
                  Share
                </button>
              )}
              {(made || end) && (
                <button
                  type="button"
                  className="bare back"
                  disabled={busy}
                  onClick={() => {
                    check(true)
                    tell('')
                  }}
                >
                  Take it back
                </button>
              )}
            </footer>
          )}
        </>
      )}
    </>
  )
  if (compact)
    return (
      <section className="kakite-desk link-sheet compact" aria-label="Link preview">
        {content}
      </section>
    )
  return (
    <Dialog.Root
      open={!signingEditor}
      onOpenChange={(open, details) => {
        if (!open && !busy && details.reason === 'escape-key' && !signingEditor) close()
      }}
    >
      <Dialog.Portal keepMounted>
        <Dialog.Viewport className="link-layer">
          <Dialog.Popup className="kakite-desk link-sheet" aria-label="Link preview" {...focus}>
            {content}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
