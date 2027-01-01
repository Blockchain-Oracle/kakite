// The answer with a few things under it that they can pick from.
import { MOST_NEXT, MOST_ROWS, type Choice } from '@kakite/core/kept/job'
import { bareName } from '@kakite/core/kept/thing'
import { z } from 'zod'
import { filesOf } from '../../files.ts'
import { answer } from '../../kept/jobs.ts'
import { isGiven, namesASite, pagesIn } from '../../kinds.ts'
import { around } from '../around.ts'
import { isOwnLink, readIn } from '../heard.ts'
import { cameFrom, endsWith, recalled } from '../the-answer.ts'
import { strings, text, tool } from '../tool.ts'

/** On a button. */
const MOST_WISH = 60
const AFew = z.object({
  says: z.string().trim().min(1),
  rows: z.array(
    z.object({
      what: z.string().trim().min(1),
      who: z.string(),
      when: z.string(),
      app: z.string(),
      link: z.string(),
      file: z.string(),
    }),
  ),
  others: z.number().catch(0),
  next: z.array(z.string()),
})
const containsValue = (value: unknown, wanted: string): boolean =>
  value === wanted ||
  (typeof value === 'object' && value !== null && Object.values(value).some((item) => containsValue(item, wanted)))

export const answerWithAFew = tool({
  name: 'answer_with_a_few',
  description:
    'Answer with a few things they can pick from: who still waits for them, what somebody attached, times they are free. This is your whole answer, so nothing comes after it. "says": the answer in one short sentence: "Two people wait for you." "rows": up to five, what matters most first. "what": what they want, or what it is, in one short line. "who": who it is from. "when": since when, or until when, the way people say it. "app": the app it is in, by its name. "link": its own address there, exactly as you got it. "file": the id of a file. Empty where it does not fit. "others": how many more there are. "next": up to three things they most likely want now, each the way they would say it to you: "Answer Maya".',
  takes: {
    says: text,
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: { what: text, who: text, when: text, app: text, link: text, file: text },
        required: ['what', 'who', 'when', 'app', 'link', 'file'],
        additionalProperties: false,
      },
    },
    others: { type: 'integer' },
    next: strings,
  },
  looks: false,
  ends: 'answers',
  /** The answer with a few things under it. An address or a file that isn't really there is left away, and no button of ours carries an address that they never said. */
  run: async (job, call, args) => {
    const its = AFew.safeParse(args),
      { known, read } = around(job)
    if (!its.success || !(its.data.rows.length || its.data.next.length)) {
      await job.save(
        job.hear(
          answer(call, {
            not_shown: its.success ? 'With nothing to show, just say your answer.' : z.prettifyError(its.error),
          }),
        ),
      )
      return true
    }
    const { says, rows, others, next } = its.data,
      ids = rows.map(({ file }) => file).filter((one) => z.uuid().safeParse(one).success),
      there = new Set(
        ids.length ? (await filesOf(job.row.owner).some({ ids, most: ids.length })).map(({ id }) => id) : [],
      )
    const wishes = next
        .map((one) => one.trim())
        .filter(
          (one) =>
            one && one.length <= MOST_WISH && !pagesIn(one).length && !namesASite(one).length && !one.includes('@'),
        )
        .slice(0, MOST_NEXT),
      more = Math.max(0, others) + Math.max(0, rows.length - MOST_ROWS)
    return endsWith(job, call, (now) => {
      // The model can name a source. Only a successful read in this exchange
      // can supply a badge. Never guess which of two accounts it meant.
      const current = now.steps.slice(now.from.began?.steps ?? 0)
      const reads = current.filter((step) => step.looks && step.source && step.at && step.stands === 'done')
      const outputs = new Map(
        now.heard
          .slice(now.from.began?.heard ?? 0)
          .filter((item) => item.type === 'function_call_output' && reads.some((step) => step.id === item.call_id))
          .map((item) => [item.call_id, readIn([item])]),
      )
      const sources = job.apps
        .map((at) => ({
          at,
          steps: reads.filter(
            (step) => step.at === at.id && step.app === at.name && (at.isOwn || step.logo === at.app),
          ),
        }))
        .filter(({ steps }) => steps.length)
      const shown: Choice[] = rows.slice(0, MOST_ROWS).map(({ what, who, when, app, link, file }) => {
        const key = bareName(app)
        const matches = key
          ? sources.filter(
              ({ at, steps }) =>
                (bareName(at.name) === key || bareName(at.label) === key) &&
                steps.some(
                  (step) =>
                    (!file || step.files?.includes(file)) &&
                    (!link || step.link === link || containsValue(outputs.get(step.id), link)),
                ),
            )
          : []
        const source = matches.length === 1 ? matches[0]!.at : undefined
        return {
          what: job.texts.fill(what),
          ...(who && { who }),
          ...(when && { when }),
          ...(source && {
            app: app.toLowerCase() === source.name.toLowerCase() ? app : source.name,
            ...(source.hasTwin && { account: source.label }),
            ...(!source.isOwn && { logo: source.app }),
          }),
          ...(link.startsWith('https://') &&
            isGiven(link, known) && {
              link,
              ...(!isOwnLink(link, read) && URL.canParse(link) && { site: new URL(link).hostname }),
            }),
          ...(there.has(file) && { file }),
        }
      })
      // Asking to display choices doesn't mean that an app was consulted.
      const origin = cameFrom(job, now)
      return {
        says: job.texts.fill(says),
        rows: shown,
        ...(more && { others: more }),
        ...(wishes.length && { next: wishes }),
        ...origin,
        ...recalled(job, [says, ...rows.map(({ what }) => what)].join('\n')),
        ...(!origin.links &&
          !origin.looked &&
          !origin.part &&
          !current.some((step) => !step.looks) && { isUnchecked: true }),
      }
    })
  },
})
