// The one way to a person's cards: what they said to one, on any device. A yes is for exactly what they saw, and it's used once.
import { type Row, type NewCard, HERE, WAITS, printOf, asCard, newCard, awaitsOf, withAwaits } from './row.ts'
import { cardInBox } from './here.ts'
import { inTurn } from './turn.ts'
import { Fault } from '@kakite/core/faults'
import { gapsIn, HOLD_UP_TO_MS, isOld, LEAVES_AFTER_MS, type Card, type ToCards } from '@kakite/core/cards/card'
import { WAY_SAYS, type Said } from '@kakite/core/cards/tone'
import { v5 as linkedId } from 'uuid'

/** A lost acknowledgement, closed window or sleeping device must never leave a runnable send. */
const ACK_ALLOWANCE_MS = 5_000
export const EXPIRES_AFTER_MS = LEAVES_AFTER_MS + HOLD_UP_TO_MS + ACK_ALLOWANCE_MS

/** Looked at so often at the most. Somebody may go back and forth between two windows. */
const LOOKS_AGAIN_MS = 20_000
const HOW_ENDED = { there: 'sent', changed: 'sent', unsure: 'unsure', no: 'not-sent' } as const

/** What they saw when they looked themselves. */
const FOUND = { there: 'sent', 'not there': 'waiting', whatever: 'left' } as const

export const mayChange = ({ stands, place }: Row) => WAITS.includes(stands) && place.fixed !== true
/** Other words on it. So whatever was said yes to before doesn't count for them. */
const changed = (row: Row, words: string) => ({
  words,
  print: printOf({ ...row, words }),
  stands: 'waiting' as const,
  tries: row.tries + 1,
  why: null,
  changedAt: new Date(),
})
/** What they changed in one of the answers stays in it, so it's still there after looking at another one. */
const withThis = ({ answers, words: was }: Row, words: string, english?: string) =>
  answers.some((one) => one.words === words)
    ? answers
    : // What it said in English was about the words before.
      answers.map(({ english: old, ...one }) =>
        one.words === was ? { ...one, words, ...(english && { english }) } : { ...one, ...(old && { english: old }) },
      )

/** The same said warmer or shorter stands beside the way they said it. What came after the one it was made from goes. With answers to pick from, it's a change in that answer. */
function withWay(row: Row, words: string, { way, english }: Pick<Said, 'way' | 'english'>): Row['answers'] {
  if (row.answers.some((one) => !one.way)) return withThis(row, words, english)
  const at = row.answers.findIndex((one) => one.words === row.words),
    before = at < 0 ? [{ says: WAY_SAYS.yours, words: row.words, way: 'yours' as const }] : row.answers.slice(0, at + 1)
  return [...before, { says: WAY_SAYS[way], words, way, ...(english && { english }) }]
}

/** They always allow this one, so it goes without a press. Only on the try that was let go for that. */
export const automatic = (place: Row['place'], tries: number) =>
  place.always === true && (tries === 1 || place.automaticAttempt === tries)

export const cardsOf = (person: string) => ({
  make: (all: NewCard[]) =>
    inTurn(person, async ({ add, next }) => {
      const made: Card[] = []
      for (const card of all) made.push(asCard(await add(newCard(person, next(), card))))
      return made
    }),

  /** Somebody wrote the same once more, warmer or shorter. It's a change like any other, and their own stays one press away. */
  inOtherWords: ({ id, print }: Pick<Card, 'id' | 'print'>, { words, ...way }: Said) =>
    inTurn(person, async ({ of, write }) => {
      const row = await of(id)
      if (row.print !== print || !mayChange(row)) throw new Fault('card-changed')
      return [asCard(await write(id, { ...changed(row, words), answers: withWay(row, words, way) }))]
    }),

  /** What they did with a card, on any device. It says how each of them stands now, also when somebody else was first. */
  do: (asked: ToCards) =>
    inTurn(person, async ({ of, write, find, add, next }): Promise<Card[]> => {
      if (asked.do === 'yes') {
        const now = Date.now(),
          all: Row[] = []
        for (const { id, print, attempt } of asked.cards) {
          const row = await of(id)
          if (attempt !== undefined && (row.tries !== attempt || !WAITS.includes(row.stands)))
            throw new Fault('card-changed')
          // Said already, here or on another device. A second yes is the same yes.
          if (!WAITS.includes(row.stands)) {
            all.push(row)
            continue
          }
          if (row.print !== print) throw new Fault('card-changed')
          if (gapsIn({ words: row.words, fixed: row.place.fixed === true }).length) throw new Fault('card-gap')
          if (!asked.old && isOld(asCard(row), now)) throw new Fault('card-old')
          // No deadline the delivery worker can claim until this same attempt finishes on screen.
          // Asked whether they sent it themselves, and they say "send it": that's answered.
          const answered = row.draft?.gone && { draft: { none: true } }
          all.push(
            await write(id, { stands: 'counting', leavesAt: null, tries: row.tries + 1, why: null, ...answered }),
          )
        }
        return all.map((row) => asCard(row, now))
      }
      if (asked.do === 'release' || asked.do === 'stop') {
        const now = Date.now(),
          all: Card[] = []
        for (const { id, print, attempt } of asked.cards) {
          const row = await of(id),
            elapsed = now - row.stoodAt.getTime()
          const matches = row.stands === 'counting' && !row.leavesAt && row.tries === attempt && row.print === print
          if (asked.do === 'stop') {
            all.push(asCard(matches ? await write(id, { stands: 'waiting' }) : row))
          } else {
            // The transaction rolls back the whole selection if even one approval is stale.
            if (!matches || elapsed < LEAVES_AFTER_MS || elapsed >= EXPIRES_AFTER_MS) throw new Fault('card-changed')
            all.push(asCard(await write(id, { leavesAt: new Date(now) })))
          }
        }
        return all
      }
      if (asked.do === 'back') {
        const all: Card[] = []
        for (const id of asked.ids) {
          const row = await of(id)
          all.push(asCard(row.stands === 'counting' ? await write(id, { stands: 'waiting', leavesAt: null }) : row))
        }
        return all
      }
      if (asked.do === 'ready') {
        const there = await find(asked.id)
        // Asked twice, because the answer got lost.
        if (there) return [asCard(there)]
        return [asCard(await add(newCard(person, next(), { id: asked.id, ...cardInBox(asked.holds, asked.device) })))]
      }
      if (asked.do === 'round') {
        const all: Card[] = []
        for (const id of asked.ids) {
          const row = await of(id),
            { over, ...its } = awaitsOf(row) ?? {},
            to =
              asked.is === 'on'
                ? its
                : {
                    ...its,
                    ...(over && { over }),
                    ...(asked.is === 'seen' ? { seen: true as const } : { over: true as const }),
                  }
          all.push(asCard(its.many ? await write(id, { place: withAwaits(row.place, to) }) : row))
        }
        return all
      }
      const row = await of(asked.id)
      if (asked.do === 'correct') {
        // A receipt is immutable. A correction can only reuse the original
        // connected account and destination, never a Mac button or old draft.
        if (
          row.stands !== 'sent' ||
          row.way !== 'app' ||
          row.does !== 'Send' ||
          row.print !== asked.print ||
          row.tries !== asked.attempt ||
          row.place.forgotten ||
          row.place.fixed ||
          !row.place.at ||
          !row.place.words ||
          !row.place.action ||
          !row.place.args ||
          row.words === asked.words
        )
          throw new Fault('card-changed')
        const id = linkedId('Kakite correction', row.id),
          previous = await find(id)
        if (previous) {
          if (
            previous.place.correctionOf !== row.id ||
            previous.words !== asked.words ||
            !WAITS.includes(previous.stands)
          )
            throw new Fault('card-changed')
          return [asCard(previous)]
        }
        const place: Row['place'] = { ...row.place, correctionOf: row.id }
        delete place.always
        delete place.signed
        delete place.automaticAttempt
        delete place.awaits
        return [
          asCard(
            await add(
              newCard(person, next(), {
                id,
                way: row.way,
                does: row.does,
                to: row.to,
                more: row.more,
                words: asked.words,
                place,
                ...(row.account && { account: row.account }),
                ...(row.app && { app: row.app }),
                ...(row.about && { about: row.about }),
              }),
            ),
          ),
        ]
      }
      if (asked.do === 'clarify') {
        // Replace only this window's unreleased attempt. Even the earlier
        // client's pending release can no longer send either version.
        if (
          row.print !== asked.print ||
          row.tries !== asked.attempt ||
          row.does !== 'Send' ||
          row.place.fixed ||
          (asked.counting
            ? row.stands !== 'counting' || row.leavesAt || Date.now() - row.stoodAt.getTime() >= EXPIRES_AFTER_MS
            : !WAITS.includes(row.stands))
        )
          throw new Fault('card-changed')
        const place =
          asked.counting && automatic(row.place, row.tries)
            ? { ...row.place, automaticAttempt: row.tries + 1 }
            : row.place
        return [
          asCard(
            await write(row.id, {
              words: asked.words,
              answers: withThis(row, asked.words),
              place,
              print: printOf({ ...row, place, words: asked.words }),
              stands: asked.counting ? 'counting' : 'waiting',
              leavesAt: null,
              tries: row.tries + 1,
              why: null,
              changedAt: new Date(),
            }),
          ),
        ]
      }
      if (asked.do === 'change') {
        const all: Card[] = []
        for (const { id, print } of [asked, ...(asked.also ?? [])]) {
          const one = await of(id)
          if (one.print !== print || !mayChange(one)) throw new Fault('card-changed')
          all.push(asCard(await write(id, { ...changed(one, asked.words), answers: withThis(one, asked.words) })))
        }
        return all
      }
      if (asked.do === 'drop') {
        const all: Card[] = []
        for (const { id, attempt } of [asked, ...(asked.also ?? [])]) {
          const one = await of(id)
          if (attempt !== undefined && one.tries !== attempt) throw new Fault('card-changed')
          all.push(asCard(WAITS.includes(one.stands) ? await write(id, { stands: 'gone' }) : one))
        }
        return all
      }
      if (asked.do === 'begin' || asked.do === 'ended') {
        if (row.way !== HERE || row.place.device !== asked.device) throw new Fault('not-yours')
        const isAtIt = row.place.began === row.tries
        if (asked.do === 'begin') {
          if (row.stands !== 'sending' || isAtIt) throw new Fault('card-changed')
          return [asCard(await write(row.id, { place: { ...row.place, began: row.tries } }))]
        }
        const { is, why } = asked.how,
          counts = isAtIt ? ['sending', 'unsure'].includes(row.stands) : is === 'there' && row.stands === 'waiting'
        return [asCard(counts ? await write(row.id, { stands: HOW_ENDED[is], why: why ?? null }) : row)]
      }
      if (asked.do === 'look') {
        const { draft } = row,
          lately = Date.now() - Date.parse(draft?.lookedAt ?? '') < LOOKS_AGAIN_MS
        if (!WAITS.includes(row.stands) || !draft?.id || draft.none || lately) return [asCard(row)]
        return [asCard(await write(row.id, { draft: { ...draft, look: true, lookedAt: new Date().toISOString() } }))]
      }
      if (asked.do === 'told') {
        const its = awaitsOf(row)
        // Who of several has answered is still looked for. Only whether they want to remind this one isn't asked twice.
        const still = its?.many && { ...its, reminded: true as const }
        return [asCard(its ? await write(row.id, { place: withAwaits(row.place, still) }) : row)]
      }
      // Back to where somebody has to say yes, whatever it was before.
      if (asked.do === 'undrop') {
        const all: Card[] = []
        for (const { id } of [asked, ...(asked.also ?? [])]) {
          const one = await of(id),
            isBack = one.stands === 'gone' && one.words
          all.push(asCard(isBack ? await write(id, { stands: 'waiting', tries: one.tries + 1 }) : one))
        }
        return all
      }
      const isGone = row.stands === 'not-sent' && row.draft?.gone === true
      if (row.stands !== 'unsure' && !isGone) return [asCard(row)]
      const stands = FOUND[asked.found]
      return [
        asCard(
          await write(row.id, {
            stands,
            ...(isGone && { why: null, draft: { none: true, ...(stands === 'sent' && { sent: true }) } }),
          }),
        ),
      ]
    }),
})
