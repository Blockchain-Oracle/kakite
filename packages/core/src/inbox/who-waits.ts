// Who still waits for an answer of theirs, and who never gave them one. Decided by the last words of each conversation, and never by an AI: nobody's mail is given away to find that out.
// The four states of a thread and “rather one too many” are from inbox-zero and warmbly: context/research/letters-that-wait.md.
import type { Asks, Message, Thread } from './thread.ts'
import { isMachine } from './machine.ts'
import { isFromSomebody, lastOf, newFrom, theirsIn, wordsIn } from './who-wrote.ts'

const DAY_MS = 86_400_000
/** People need a day or two. Before that nobody is asked for it. */
export const GETS_MS = 2 * DAY_MS

/* ---------- what the last words are ---------- */

/** Nothing comes after it. Longer than that, and somebody has to look at it. */
const MOST_ENDS = 90,
  /** They say it themselves, wherever it stands. */
  NO_ANSWER =
    /\b(?:no need to (?:reply|answer|respond|write back)|no (?:reply|answer|response) (?:is )?(?:needed|necessary|required)|(?:you )?do(?:n['’]?t| not) (?:have|need) to (?:reply|answer))\b/i,
  /** Each piece of it is one of these, or the name of whoever wrote it. In the languages most people write in. */
  ENDS = new RegExp(
    `^(?:${[
      String.raw`(?:ok(?:ay)?|yes|yep|yeah|sure|right|no(?:pe)?(?: thanks?)?|good|great|perfect|super|cool|nice|lovely|wonderful|awesome|amazing|excellent|brilliant|fine|done|noted|got it|understood|will do|deal|agreed)(?: then)?`,
      String.raw`(?:many |so many )?thank(?:s|you| you)(?: (?:so much|very much|a lot|a million|again|for .{1,40}|my dear|dear))?|thx|cheers|much appreciated`,
      String.raw`(?:that |this |it )?(?:sounds|looks|works|is|['’]s) (?:good|great|perfect|fine|lovely)(?: (?:to|for|with) me)?|works for me`,
      String.raw`see (?:you|ya|u)(?: .{1,24})?|(?:i(?:['’]m| am) )?looking forward(?: to .{1,24})?|(?:can['’]?t|cannot) wait`,
      String.raw`(?:good ?)?bye|take care|(?:have|enjoy) (?:a|an|your|the) (?:(?:good|great|nice|lovely|wonderful|safe|happy|blessed|beautiful|rest of) )+.{1,16}|all the best|(?:best|kind|warm) (?:regards|wishes)|best|regards|love|hugs|xx*|xo(?:xo)*`,
      String.raw`you['’]?(?:re| are) welcome|no (?:problem|worries)|my pleasure|any ?time|(?:same )?to you too|you too|likewise`,
      // German, French, Spanish, Portuguese, Italian, Dutch.
      String.raw`(?:vielen |herzlichen |besten |lieben )?dank(?:e)?(?: (?:dir|euch|ihnen|schön|sehr))*|alles klar|passt|prima|gerne?|bis (?:dann|bald|morgen|später)|(?:liebe|viele|beste|schöne) grüße|lg|vg|tschüss`,
      String.raw`merci(?: beaucoup| bien)?|d['’]accord|parfait|à (?:bientôt|demain|plus)|bisous|cordialement`,
      String.raw`(?:muchas )?gracias|vale|perfecto|genial|de acuerdo|nos vemos|hasta (?:luego|mañana|pronto)|un abrazo|saludos`,
      String.raw`(?:muito )?obrigad[oa]|combinado|perfeito|até (?:logo|amanhã|breve)|abraços?`,
      String.raw`grazie(?: mille)?|va bene|perfetto|a (?:presto|domani)|ciao|dank je(?: wel)?|bedankt|prima|tot (?:dan|morgen|straks)|groetjes`,
    ].join('|')})$`,
    'iu',
  ),
  /** “Thanks, Kemi!” A day is no name. */
  CALLED =
    /(?<=[\p{L}!]), \p{Lu}[\p{Ll}'’-]+(?=\s*(?:[.!\n]|$))(?<!, (?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|, To(?:day|morrow|night))/gu,
  /** “Hi Kemi”, and the whole rest of that line. */
  HELLO = /^(?:hi|hey|hello|dear|hallo|liebe[rs]?|salut|bonjour|hola|olá|oi|ciao|hoi)\b[^\n,!.]{0,40}$/i

const letters = (text: string) => text.replaceAll(/[^\p{L}\p{N}'’ ]/gu, ' ').trim()
/** “Great, see you then!” wants nothing more. A question, a date or a number does. */
export function endsIt({ words, by }: Pick<Message, 'words' | 'by'>) {
  if (/[?？؟]/.test(words)) return false
  if (NO_ANSWER.test(words)) return true
  const names = by.name.toLowerCase().split(/\s+/),
    pieces = words
      .replaceAll(CALLED, '')
      .split(/[.!,;:\n…–—]+/u)
      .map((piece) => letters(piece).replaceAll(/\s+/g, ' '))
      .filter(Boolean)
  return (
    words.length <= MOST_ENDS &&
    words.trim() !== '' &&
    // “Hi Kemi” alone is somebody who wants to talk. Nothing but a smile isn't.
    (!pieces.length || pieces.some((piece) => ENDS.test(piece))) &&
    pieces.every((piece, i) => ENDS.test(piece) || (i === 0 && HELLO.test(piece)) || isName(piece, names))
  )
}
const isName = (piece: string, names: readonly string[]) =>
  piece
    .toLowerCase()
    .split(' ')
    .every((word) => names.includes(word))

/** They want to know something, or want something done. */
const ASKS_FOR =
  /[?？؟]|\b(?:let (?:me|us) know|tell (?:me|us)|please (?:send|confirm|reply|answer|respond|call|tell|write|let|check|sign|pay|bring)|(?:can|could|would|will) you|waiting for your|hear from you|get back to me)\b/i
export const asksSomething = (words: string) => ASKS_FOR.test(words)

/* ---------- who ---------- */

/** From when on somebody waits: their first words since the last of theirs. Or, when nobody answered, since they asked. */
export const waitsSince = (thread: Pick<Thread, 'said'>) => (theirsIn(thread)[0] ?? lastOf(thread)).at
const since = (thread: Thread) => Date.parse(waitsSince(thread))

/** It's for everybody who buys there, so nobody waits. */
const TO_ALL =
    /^(?:dear|hello|hi|hey)\s+(?:(?:valued|our|all|dear)\s+)?(?:customers?|clients?|subscribers?|users?|members?|guests?|shoppers?|passengers?|account holders?)\b/i,
  /** Somebody who writes that often without ever asking or getting an answer isn't waiting for one. */ TOO_OFTEN = 3
/** Shops that don't say it's an advert. They only tell, again and again, and never got a word back. */
function onlyTells(all: readonly { thread: Thread; asks: boolean }[]) {
  const times = new Map<string, number>()
  for (const { thread, asks } of all) {
    const { address } = lastOf(thread).by
    if (address && !asks && !thread.said.some(({ isMine }) => isMine)) times.set(address, (times.get(address) ?? 0) + 1)
  }
  return ({ thread, asks }: { thread: Thread; asks: boolean }) =>
    !asks && (times.get(lastOf(thread).by.address ?? '') ?? 0) >= TOO_OFTEN
}

/** Whoever asked something comes first, and of those the one who's waited longest. Rather one too many than one too few: “Nobody's waiting for you” has to be true. */
export function waitingIn(all: readonly Thread[]) {
  const could = all
      .filter((thread) => {
        const last = lastOf(thread)
        // Whoever asks them to come always waits for a yes or a no.
        if (thread.invites) return true
        return (
          isFromSomebody(thread) &&
          !last.isCopy &&
          last.isInvite !== 'tells' &&
          !TO_ALL.test(last.words.trim()) &&
          !endsIt(last)
        )
      })
      .map((thread) => ({ thread, asks: thread.invites !== undefined || asksSomething(wordsIn(thread)) })),
    isNoise = onlyTells(could)
  return could
    .filter((one) => !isNoise(one))
    .toSorted((a, b) => Number(b.asks) - Number(a.asks) || since(a.thread) - since(b.thread))
    .map(({ thread }) => thread)
}

/** They asked somebody something, and nothing came. What's newest matters most. */
export const unansweredIn = (all: readonly Thread[], now: number) =>
  all
    .filter((thread) => {
      const { isMine, to, words, at } = lastOf(thread)
      return isMine && to && !isMachine(to) && asksSomething(words) && now - Date.parse(at) >= GETS_MS
    })
    .toSorted((a, b) => since(b) - since(a))

export const FITS: Record<Asks, (all: readonly Thread[], now: number) => Thread[]> = {
  new: newFrom,
  waits: waitingIn,
  never: unansweredIn,
}
