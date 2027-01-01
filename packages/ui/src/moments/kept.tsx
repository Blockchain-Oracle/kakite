// What became of your words when they're for nobody else: a phrase for when you're out, a text with a name, something that couldn't be begun, or words that wait for the internet.
import { asFault, FAULTS, type FaultCode } from '@kakite/core/faults'
import { bareName, nameOf, nextOf, type Body, type Change } from '@kakite/core/kept/thing'
import { addressOf } from '@kakite/core/places'
import { timeOf } from '@kakite/core/when'
import { Trash2 } from 'lucide-react'
import { use, useEffect, useEffectEvent, useState } from 'react'
import { bringBack, type Made } from '../data/making.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { inShort } from '../frame/seen.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useThrowsAway } from '../use/bin.ts'
import { useNote } from '../use/note.ts'
import { useEngine } from '../use/provider.tsx'
import { useSave, useWaiting } from '../use/things.ts'
import { Line, undoes, type Act } from './line.tsx'
import { OwnSays } from './sign-it.tsx'

/** It was about something else, so it isn't a note. Now it is after all. */
function useWritesInstead({ gone }: Pick<Made, 'gone'>, signed: string, done: () => void): Act[] {
  const save = useSave(),
    tell = useNote()
  return gone
    ? [
        {
          says: 'Write it instead',
          does: () => {
            void save(bringBack(gone, signed)).then(
              () => tell({ words: 'Kept as a note.' }),
              (error) => tell({ words: asFault(error).says }),
            )
            done()
          },
        },
      ]
    : []
}
/** Takes back what was kept. What they signed is a note then: perhaps it was never meant to be saved. */
function useTakesBack({ gone }: Pick<Made, 'gone'>, signed: string, done: () => void) {
  const save = useSave(),
    tell = useNote()
  return (change: Change) => {
    const all = [change, ...(gone ? [bringBack(gone, signed)] : [])]
    void Promise.all(all.map((one) => save(one))).catch((error) => tell({ words: asFault(error).says }))
    done()
  }
}

type Its = { made: Made; signed: string; done: () => void }

/** Something to say when they're out. */
export function KeptPhrase({
  made: { note, was, gone },
  signed,
  done,
}: Omit<Its, 'made'> & { made: Pick<Made, 'note' | 'was' | 'gone'> }) {
  const { go } = useWhere(),
    takesBack = useTakesBack({ ...(gone && { gone }) }, signed, done)
  return (
    <Line
      says={was ? 'You have this one already.' : 'Ready for when you’re out.'}
      words={note.words}
      acts={[
        {
          says: 'All your phrases',
          does: () => {
            done()
            go(addressOf('in-person', 'phrases'))
          },
        },
        ...(was ? [] : [undoes(() => takesBack(nextOf(note, { gone: true })))]),
      ]}
    />
  )
}

/** They signed the name of a text they saved. */
export function Saved({ made, signed, done }: Its) {
  const { words, which, name = '' } = made.written!,
    [picked, pick] = useState<{ name: string; words: string }>(),
    text = which ? picked : { name, words },
    instead = useWritesInstead(made, signed, done)
  if (!text)
    return (
      <Line
        says="Which one?"
        acts={[...(which ?? []).map((one) => ({ says: nameOf(one, which!), does: () => pick(one) })), ...instead]}
      />
    )
  return (
    // Signing only its name can't have meant anything else.
    <Line says={`${text.name}.`} words={text.words} acts={bareName(name) === bareName(signed) ? [] : instead}>
      <Copy className="main" words={text.words} />
    </Line>
  )
}

/** They told Kakite a text or a way of writing to keep. */
export function Learned({ made, signed, done }: Its) {
  const { note, was, written } = made,
    { go } = useWhere(),
    takesBack = useTakesBack(made, signed, done),
    isText = note.kind === 'text',
    { name } = note.body as Body<'text' | 'voice'>
  if (written?.is === 'save' && note.kind === 'note')
    return <Line says={`What should I save? Sign it, and then “save that as ${name ?? written.name ?? ''}”.`} />
  return (
    <Line
      says={`${was ? 'Changed' : 'Saved'}. Sign “${name}” ${isText ? 'to use it.' : 'and I write like this.'}`}
      words={note.words}
      acts={[
        {
          says: 'Change it',
          does: () => {
            done()
            go(addressOf('you', isText ? 'texts' : 'writing'))
          },
        },
        undoes(() => takesBack(was ? nextOf(note, { words: was.words }) : nextOf(note, { gone: true }))),
      ]}
    />
  )
}

/** “Shorter”, with a card in front of them. That can go back too. */
export function OfCard({
  made,
  signed,
  changeCard,
  done,
}: Its & { changeCard?: ((to: string) => Promise<void>) | undefined }) {
  const { says, was } = made.ofCard!,
    instead = useWritesInstead(made, signed, done)
  return (
    <Line
      says={says}
      acts={[
        ...(was !== undefined && changeCard ? [{ says: 'The one before', does: () => void changeCard(was) }] : []),
        ...instead,
      ]}
    />
  )
}

/** It couldn't be begun. Their words are kept, so nothing has to be signed twice. */
export function NotBegun({ why, signed, again }: { why: FaultCode; signed: string; again: () => void }) {
  return (
    <Line
      says={FAULTS[why].says}
      small="I kept your words."
      words={signed}
      again={FAULTS[why].again ? again : undefined}
    />
  )
}

/* ---------- they wait for the internet ---------- */

/** Later than this it may mean something else by now, like "in ten minutes". Then it asks. */
const STILL_MEANT_MS = 120_000

/** Home shows it too, once nobody does here any more. */
function useShownHere(id: string) {
  const engine = useEngine()
  useEffect(() => engine.wishes.shows(id), [engine, id])
}

type Waits = { note: Change; goOn: () => void; /** Nobody wants it any more. */ done: () => void }
/** It couldn't reach us, so it waits on this device and goes by itself. As soon as it's there, it goes on with what they wanted. */
export function UntilSent({ note, why, goOn, late, done }: Waits & { why: FaultCode; late: () => void }) {
  useShownHere(note.id)
  const onPaper = use(AnswerOnPaper),
    waits = useWaiting().find(({ change }) => change.id === note.id),
    throwsAway = useThrowsAway(),
    [since] = useState(Date.now)
  // It's put there a moment after this is drawn. Taken back or changed somewhere else, it isn't this one any more.
  const [is, setIs] = useState<'coming' | 'waits' | 'sent' | 'other'>('coming')
  if (is === 'coming' && waits) setIs('waits')
  if (is === 'waits' && waits && waits.change.mark !== note.mark) setIs('other')
  if (is === 'waits' && !waits) setIs('sent')
  const sent = useEffectEvent(() => (Date.now() - since < STILL_MEANT_MS ? goOn : late)())
  useEffect(() => {
    if (is === 'sent') sent()
  }, [is])
  const its = waits?.stuck ?? why,
    isOffline = its === 'no-internet'
  return (
    <section className="waits-for-net" data-only data-over={onPaper ? undefined : ''} role="status">
      <p className="exact" dir="auto">
        {note.words}
      </p>
      <b>Kept, {timeOf(note.madeAt)}</b>
      <OwnSays words={FAULTS[its].says} />
      <small>
        {isOffline ? 'I’ll answer it when the internet’s back' : `${inShort(its)} I’ll go on as soon as I can.`}
      </small>
      <div className="acts">
        <Button
          look="round"
          aria-label="Throw it away"
          title="Throw it away"
          onClick={() => {
            throwsAway(note)
            done()
          }}
        >
          <Trash2 size={22} aria-hidden />
        </Button>
      </div>
    </section>
  )
}

export function SentLate({ note, goOn }: Omit<Waits, 'done'>) {
  useShownHere(note.id)
  return (
    <Line
      says="It’s back, and your words are kept. Shall I go on with this?"
      words={note.words}
      acts={[{ says: 'Go on', does: goOn, isMain: true }]}
    />
  )
}
