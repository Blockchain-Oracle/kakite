'use client'

import { Check } from 'lucide-react'
import { useState } from 'react'
import type { BoxAnswer } from '@app/core/doing/contract'
import { dateInWords } from '@app/core/doing/date-in-words'
import { doingWords } from '@app/core/i18n/doing'
import type { FillResult, FilledBox } from '@app/core/mac/contract'
import type { Line } from '@app/core/memory/contract'
import { Button, TextButton } from '../components/button'
import { useDevice } from '../frame/device'
import { WordsHole } from './hole'
import { ActKey, KEY_ROW, Keys, runs } from './keys'
import type { CardProps } from './task-card'

type Filling = { step: 'none' | 'filling' | 'filled' | 'undone' } | { step: 'stopped'; why: Exclude<FillResult['how'], 'filled'> }

/** The answers for a form, one line for each box, before any of it goes in. It never presses the form's own button. */
export function FillCard({ plan, language, act, look, checked, ways, toldBy = [] }: CardProps<'fill'> & { toldBy?: readonly Line[] }) {
  const device = useDevice()
  const words = doingWords(language)
  const { fill } = words
  const [now, setNow] = useState<Filling>({ step: 'none' })
  const [boxes, setBoxes] = useState<ReadonlyMap<string, FilledBox>>(new Map())
  const isIn = now.step === 'filled'
  const toWrite = plan.boxes.filter(({ isPick }) => !isPick)

  const change = (id: string, text: string) => {
    setBoxes(new Map())
    setNow({ step: 'none' })
    const box = plan.boxes.find((one) => one.id === id)
    // Emptied, it's left out, and stands with the ones nothing was said about.
    if (box && !text) return act.changePlan({ ...plan, boxes: plan.boxes.filter((one) => one !== box), empty: [...plan.empty, box.label] })
    act.changePlan({ ...plan, boxes: plan.boxes.map((one) => (one.id === id ? { ...one, text, recalled: undefined } : one)) })
  }
  const send = async (answers: Parameters<NonNullable<typeof device.fillForm>>[0]) => (await device.fillForm?.(answers).catch(() => undefined)) ?? { how: 'failed' as const, boxes: [] }
  const putIn = async () => {
    if (now.step === 'filling') return
    setNow({ step: 'filling' })
    const { how, boxes: done } = await send(toWrite.map(({ id, old, text }) => ({ id, old, text })))
    if (how !== 'filled') return setNow({ step: 'stopped', why: how })
    setBoxes(new Map(done.map((box) => [box.id, box])))
    setNow({ step: 'filled' })
    act.done(`${words.did.fill}: ${plan.boxes.map(({ label, text }) => `${label}: ${text}`).join('; ')}`)
  }
  const undo = async () => {
    const back = toWrite.flatMap(({ id, old }) => {
      const box = boxes.get(id)
      return box && box.how !== 'left' ? [{ id, old: box.now, text: old }] : []
    })
    const { how } = await send(back)
    if (how !== 'filled') return setNow({ step: 'stopped', why: how })
    setBoxes(new Map())
    setNow({ step: 'undone' })
  }

  const { empty, unplaced } = plan
  const missed = unplaced.filter((fact) => fact !== 'not')
  const says =
    now.step === 'stopped' ? (
      fill.stopped[now.why]
    ) : now.step === 'undone' ? (
      words.undone
    ) : isIn ? (
      <span>
        <span className="font-semibold">{[...boxes.values()].some(({ how }) => how === 'left') ? fill.part : fill.done}</span> {fill.submit}
      </span>
    ) : undefined
  const undoing = isIn && <TextButton onClick={() => void undo()}>{words.undo}</TextButton>
  const key = toWrite.length > 0 && (
    <Button look={look} onClick={() => void putIn()} disabled={isIn} className="px-5" {...runs(look, isIn)}>
      {now.step === 'filling' ? fill.filling : fill.fill} {look === 'primary' && <ActKey />}
    </Button>
  )
  return (
    <>
      <dl className="fill">
        {plan.boxes.map((box) => (
          <Row key={box.id} box={box} filled={boxes.get(box.id)} from={toldBy.find(({ id }) => id === box.recalled)} language={language} onChange={(text) => change(box.id, text)} />
        ))}
      </dl>
      {missed.length > 0 && (
        <p className="mt-3 text-body font-medium text-pretty">
          {fill.unplaced} <span className="worth-a-look">{missed.join(', ')}</span>
        </p>
      )}
      {unplaced.includes('not') && <p className="mt-3 text-body font-medium text-pretty">{fill.noNot}</p>}
      {empty.length > 0 && <p className="mt-3 line-clamp-2 text-body text-pretty text-ink-quiet">{`${fill.empty} ${empty.join(', ')}`}</p>}
      {look === 'quiet' ? (
        <Keys look={look} said={says && <>{says} {undoing}</>}>
          {key}
        </Keys>
      ) : (
        <>
          {checked}
          {/* However long the form is, the key and what became of it stay in sight. */}
          <div className={`fades-above ${KEY_ROW} sticky bottom-[var(--bar,0px)] mt-3 gap-y-2 bg-white pt-3 pb-1.5`}>
            <output className={says ? 'basis-full px-2 text-body text-pretty' : 'sr-only'}>{says}</output>
            {isIn ? undoing : key}
            {ways}
          </div>
        </>
      )}
    </>
  )
}

type RowProps = { box: BoxAnswer; filled?: FilledBox; /** The kept line it was taken from. */ from?: Line; language: Parameters<typeof doingWords>[0]; onChange: (text: string) => void }

/** What the form asks, what goes there, and where that's from if it wasn't signed. */
function Row({ box: { label, text, old, isPick }, filled, from, language, onChange }: RowProps) {
  const { copy } = useDevice()
  const { fill, copy: copyWord, copied } = doingWords(language)
  const [isCopied, setIsCopied] = useState(false)
  const isIn = filled?.how === 'filled'
  const note = filled?.how === 'other' ? (
    fill.changed(filled.now)
  ) : filled?.how === 'left' ? (
    <>
      {fill.left} <TextButton onClick={() => void copy(text).then(() => setIsCopied(true))}>{isCopied ? copied : copyWord}</TextButton>
    </>
  ) : isPick ? (
    fill.pick
  ) : isIn ? undefined : from ? (
    fill.remembered(new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(from.at))
  ) : old.trim() && old.trim() !== text ? (
    fill.instead(old.trim())
  ) : (
    // "04/01/2027" is two different days, depending on who reads it.
    dateInWords(text, label, language)
  )
  return (
    <div className="fill-row">
      <dt>{label}</dt>
      <dd>
        <WordsHole name={label} value={text} look={from ? 'fact' : 'plain'} onChange={onChange} mayBeEmpty />
        {note && <span className="fill-note">{note}</span>}
      </dd>
      <span className="fill-tick" data-in={isIn}>
        <Check aria-hidden strokeWidth={3} />
        {isIn && <span className="sr-only">{fill.isIn}</span>}
      </span>
    </div>
  )
}
