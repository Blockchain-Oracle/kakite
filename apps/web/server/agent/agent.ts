// The interpreter with hands that can only look. What someone signed becomes words, an answer, or a card with everything that's about to happen.
// Nothing it's given, finds or says is logged or kept. A turn that waits is in memory for two minutes.
import 'server-only'
import type { AgentGoesOn, AgentPart, AgentStart } from '@app/core/agent/contract'
import { SigningError } from '@app/core/signing/contract'
import { canConnect, connectedOf } from '../connected/apps'
import { ledger } from '../db'
import type { Who } from '../ledger'
import { lookedAt, numbered } from '../remembered'
import { finish, type Known } from './finish'
import { type Hands, newProgress, type Progress, takeTurns, takeUp } from './loop'
import { type AgentAnswer, asNote, asPicked, asResult, askModel } from './model'
import { hasDevice, opening } from './rules'
import { type Reach, toolsFor } from './tools'
import { openTurns } from './turns'

type Turn = { person: string; progress: Progress; known: Known; hasForm: boolean }
const turns = openTurns<Turn>()

const isZone = (zone: string) => {
  try {
    return Boolean(Intl.DateTimeFormat('en', { timeZone: zone }))
  } catch {
    return false
  }
}

async function start(asked: AgentStart, who: Who): Promise<Turn> {
  if (!isZone(asked.zone)) throw new SigningError('unknown')
  const { zone, has, ...request } = asked
  // Words for somebody are written, not looked up in an app. Only their list of apps is asked for, never what's in them.
  const apps = canConnect() && request.must !== 'write' ? (await connectedOf(who.person).catch(() => [])).map(({ slug, name }) => ({ slug, name })) : []
  /** Somebody else's words, out of an app, their mail, a call or an answer from before: they could be written to steer it. */
  const hasRead = () => reach.looks.length > 0 || Boolean(request.earlier?.length) || Boolean(known.request.remembered?.lines.some((line) => line.said === 'them' || line.in))
  const reach: Reach = { who, apps, has, now: request.now, zone, signed: request.signed, looks: [], hasRead }
  const known: Known = { request, reach, picked: request.told?.answer }
  return { person: who.person, progress: newProgress(opening(asked, apps)), known, hasForm: request.front?.boxes !== undefined }
}

const NOT_THERE = { off: 'was never switched on', failed: 'did not answer' }

function goOn({ got, picked, ...paused }: AgentGoesOn, who: Who): Turn | undefined {
  const turn = turns.take(paused, who.person)
  if (!turn) return undefined
  const { known, progress } = turn
  const before = known.request.remembered
  if (got) known.request = { ...known.request, remembered: { lines: [...(before?.lines ?? []), ...got.lines], calendar: got.calendar ?? before?.calendar, mail: got.mail ?? before?.mail } }
  if (picked) known.picked = [known.picked, picked].filter(Boolean).join('\n')
  const { now } = known.request
  takeUp(progress, { got, picked }, {
    asResult,
    asPicked,
    asText: (all) => [numbered([...(before?.lines ?? []), ...all.lines], now, before?.lines.length ?? 0).text, lookedAt(all, now), ...(all.missing ?? []).map(({ app, why }) => `The ${app} on their computer ${NOT_THERE[why]}, so nobody knows what is in it. If the answer would be there, it is "unknown".`)].filter(Boolean).join('\n'),
  })
  return turn
}

/** One turn, from what they signed to something to look at, or the part of it until their device is needed. */
export async function* runAgent(asked: AgentStart | AgentGoesOn, who: Who, signal: AbortSignal): AsyncGenerator<AgentPart> {
  const turn = 'signed' in asked ? await start(asked, who) : goOn(asked, who)
  if (!turn) return void (yield { part: 'gone' })
  const { known, progress, hasForm } = turn
  const { reach } = known
  const ask = askModel({ hasForm, hasApps: reach.apps.length > 0, hasDevice: known.request.must !== 'write' && hasDevice(reach.has) })
  const hands: Hands<AgentAnswer> = {
    model: (items, how) => {
      const refused = ledger().countUse('writing', who)
      if (refused) throw new SigningError(refused)
      return ask(items, how)
    },
    tool: toolsFor(reach),
    finish: (answer, isLastTry) => finish(answer, known, isLastTry),
    pause: () => turns.keep(turn),
    asResult,
    asNote,
    signal,
  }
  yield* takeTurns(progress, hands)
}
