import { useRef } from 'react'
import { Trash2 } from 'lucide-react'
import { asDraft } from '../../data/making.ts'
import { asChange, type MyCard, type Of } from '@kakite/core/kept/kept'
import { useSave } from '../../use/things.ts'
import { CardMark } from '../../moments/card-head.tsx'
import { names, standsLine } from '@kakite/core/cards/says'
import { useDesk, useDeskDraft } from '../../frame/desk.tsx'
import { notYet, useNote } from '../../use/note.ts'
import { howItWent } from '../../data/letter-goes.ts'
import { useInFront } from '../../frame/shape-context.ts'
import { SignIt } from '../../moments/sign-it.tsx'
import { Go, useWhere } from '../../parts/which-window.tsx'
import { Button } from '../../parts/button.tsx'
import { useBin } from './bin.tsx'
import { dateOf, useToday, weekday } from './day.tsx'
import { timeOf } from '@kakite/core/when'
import { More } from '../../parts/more.tsx'
import { Opens } from '../../parts/opens.tsx'
import { NoteMark } from '../../parts/saved-mark.tsx'
import { whatIsWrong } from './line.tsx'

const longLetter = 90
const drop = (said: string) =>
  /^(?:please )?(?:throw (?:it|this) away|delete (?:it|this letter|this message))(?: please)?[.!?]*$/i.test(said.trim())
const again = /^(?:please )?(?:use|send) (?:it|this) again(?: please)?[.!?]*$/i

export const letterCommand = (said: string) => again.test(said.trim()) || drop(said)

function Delivery({ card }: { card: MyCard }) {
  const today = useToday()
  const { link, draft, app = 'the app' } = card,
    sent = Date.parse(card.stoodAt)
  return (
    <>
      <p className="delivery">
        {card.here || card.stands === 'left' ? (
          standsLine(card)
        ) : (
          <time dateTime={card.stoodAt}>
            Sent on {weekday.format(sent)}, {dateOf(sent, today)} at {timeOf(card.stoodAt)}.
          </time>
        )}
      </p>
      {card.stands === 'sent' && link?.startsWith('https://') && (
        <a className="link" target="_blank" rel="noreferrer" href={link}>
          Open in {app}
        </a>
      )}
      {draft?.isTheirs && (
        <p className="delivery">
          You changed the draft in {app}, so it’s still there.
          {draft.link?.startsWith('https://') && (
            <>
              {' '}
              <a className="link" target="_blank" rel="noreferrer" href={draft.link}>
                Look at it
              </a>
            </>
          )}
        </p>
      )}
    </>
  )
}

// A receipt never registers as a card waiting for permission. Only its
// words cross into a fresh draft, with no recipient or delivery details.
export function SavedLetter({ record }: { record: MyCard | Of<'note'> }) {
  const { go } = useWhere(),
    tell = useNote(),
    save = useSave()
  const { letter, editLetter } = useDeskDraft(),
    { active, clear } = useDesk()
  const { remove } = useBin()
  const card = 'stands' in record ? record : undefined
  const note = 'kind' in record ? record : undefined
  const { words } = record
  const who = card ? names(card) : note?.body.to
  const address = card?.to.map((one) => one.address || one.name).join(', ')
  const source = card && [card.app, card.account].filter(Boolean).join(' · ')
  const uncertain = card?.stands === 'left'
  const reuse = () => {
    if (uncertain || !words.trim()) return
    clear()
    if (letter) tell({ words: 'Finish your open letter first.' })
    else editLetter({ words, to: '' })
    go('/home')
  }
  const bin = useRef<HTMLButtonElement>(null)
  const discard = () => {
    remove(record, who ? 'Letter to ' + who : 'Message')
    go('/library', true)
  }
  const revision = card?.n ?? note?.saw.at(-1)
  useInFront({
    ...(!uncertain && {
      asks: {
        isStill: () => bin.current?.dataset.revision === String(revision),
        answers: [{ is: 'throw it away', press: 'Delete from Library', hears: drop, does: discard }],
      },
    }),
    over: true,
    said: (what) => (what === 'hold' ? undefined : uncertain ? 'I don’t know if it went.' : 'This is a saved letter.'),
    heard: (said) => {
      if (!again.test(said.trim())) return undefined
      if (uncertain) return 'I don’t know if it went. Check in the app first.'
      if (!words.trim()) return 'There are no words to copy.'
      reuse()
      return ''
    },
  })
  const correct = async (one: Of<'note'>) => {
    try {
      await save(asDraft(asChange(one)))
    } catch (error) {
      tell(notYet(error))
    }
  }
  return (
    <article className="reading-paper saved-message">
      <header className="reading-title">
        {card ? <CardMark card={card} /> : <NoteMark to={who} />}
        <div>
          <b dir="auto">{who || 'A message'}</b>
          {address && card?.to.some((one) => one.address && one.address !== one.name) && (
            <small dir="auto">{address}</small>
          )}
          {source && <small dir="auto">{source}</small>}
        </div>
        <Go to={['library']} replace className="reading-close">
          Close
        </Go>
      </header>
      <div className="reading-body">
        {card?.about && <b dir="auto">{card.about}</b>}
        <h3>You wrote</h3>
        <p
          className="letter-text"
          data-long={words.length > longLetter || undefined}
          dir="auto"
          lang={note?.body.language}
        >
          {words}
        </p>
        {card?.more && <More more={card.more} />}
        {card && <Delivery card={card} />}
        {note?.body.went && (
          <>
            <p className="delivery">
              {howItWent(note.body.went)}. {whatIsWrong(note)}
            </p>
            {note.body.went.how === 'given' && <p className="delivery">Press Send in that app, if you haven’t yet.</p>}
            <Opens
              rows={[
                ...(note.body.english
                  ? [{ id: 'english', says: 'In English', inside: <p dir="auto">{note.body.english}</p> }]
                  : []),
                ...(note.body.signed && !note.body.offered
                  ? [{ id: 'yours', says: 'Your own words', inside: <p dir="auto">{note.body.signed}</p> }]
                  : []),
              ]}
            />
            <button className="link" type="button" disabled={active || note.waiting} onClick={() => void correct(note)}>
              It still waits
            </button>
          </>
        )}
      </div>
      <footer className="reading-actions">
        {!uncertain && words.trim() && (
          <Button disabled={active} onClick={reuse}>
            Use it again
          </Button>
        )}
        {words.trim() && <SignIt words={note?.body.english ?? words} isOnPage />}
        {!uncertain && (
          <button
            type="button"
            ref={bin}
            data-revision={revision}
            className="remove-saved"
            aria-label="Delete from Library"
            disabled={active}
            onClick={discard}
          >
            <Trash2 size={21} aria-hidden />
          </button>
        )}
      </footer>
    </article>
  )
}
