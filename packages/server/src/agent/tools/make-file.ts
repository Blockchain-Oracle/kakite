// Makes a file for them, or several.
import { asFault, Fault } from '@kakite/core/faults'
import { fileNameOf, MOST_FILES_AT_ONCE, MOST_GIVEN, runsWhenOpened } from '@kakite/core/kept/file'
import { z } from 'zod'
import { A_BOX_MICROS } from '../../box.ts'
import { filesOf, keepFiles, newFile, type ToKeep } from '../../files.ts'
import { leadsOut } from '../../inside.ts'
import { answer } from '../../kept/jobs.ts'
import { isGiven, pagesIn } from '../../kinds.ts'
import { make, type Given, type Made } from '../../making.ts'
import { around, isStrange } from '../around.ts'
import { strings, text, tool } from '../tool.ts'
import type { Working } from '../working.ts'

/** Held for each of them, while it's made. What it didn't cost goes back. */
const A_FILE_MICROS = 250_000 + A_BOX_MICROS
const THEIR_PICTURE = 'their_picture'
const ToMake = z.object({
  name: z.string().trim().min(1),
  what: z.string().trim().min(1),
  several: z.array(z.object({ name: z.string(), how: z.string() })),
  to_pick: z.boolean(),
  changes: z.string(),
  from: z.array(z.string()),
})

export const makeFile = tool({
  name: 'make_file',
  description:
    'Make a file for them: a letter, a budget, a poster, slides, any kind. They get it to open, print and send. Whoever makes it sees nothing but "what", so write down there everything it needs: every word, name, number and day they gave you or you looked up, what it is for, and how it should look if they said so. Never add a fact of your own. Leave out what you don\'t know: it stays open in the file, and you are told. "name": what people would call it, without its kind. "several": empty for one file. For more, each one\'s own name and what is different about it. "to_pick": they are looks of the same thing, and they pick one. "changes": the id of the file that this is a new version of, or empty. The rest of it stays as it was. "from": the ids of other files it needs, and "their_picture" for the picture they gave you.',
  takes: {
    name: text,
    what: text,
    several: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: text, how: text },
        required: ['name', 'how'],
        additionalProperties: false,
      },
    },
    to_pick: { type: 'boolean' },
    changes: text,
    from: strings,
  },
  looks: false,
  /** Nothing is kept until all of it is there, and then in the same step as the answer. So a second try, or Stop, leaves nothing lying about. */
  run: async (job, call, args) => {
    const { owner } = job.row,
      its = ToMake.safeParse(args),
      mine = filesOf(owner)
    if (!its.success) return job.back(call, { did_not_work: `That isn't what it takes: ${z.prettifyError(its.error)}` })
    const { name, what, to_pick: picks, changes, from } = its.data,
      several = its.data.several.slice(0, MOST_FILES_AT_ONCE),
      each = several.length > 1 ? several : [{ name, how: several[0]?.how ?? '' }]
    // It's opened and sent later, and then it looks like theirs.
    if (isStrange(job, [name, what, ...several.flatMap((one) => [one.name, one.how])].join('\n')))
      return job.back(call, { did_not_work: 'There is an address in it that nobody gave you. Leave that out.' })
    const room = await mine.room()
    if (room <= 0) return job.back(call, { did_not_work: asFault(new Fault('files-full')).says })
    const wanted = [...new Set([changes, ...from].map((one) => one.trim()).filter(Boolean))].slice(0, MOST_GIVEN),
      give = (await Promise.all(wanted.map((one) => given(job, one)))).filter((one) => one !== undefined)
    if (give.length < wanted.length)
      return job.back(call, { did_not_work: 'One of those files isn’t there. Find its id with their_notes.' })
    const shown = { says: several.length > 1 ? `${name} (${several.length})` : name },
      isAt = (made: number) =>
        job.step(call.call_id, { ...shown, stands: 'doing', looks: true, makes: each.length, made })
    let made = 0,
      tells = isAt(made)
    await tells
    const all = await job.whileOurs((signal) =>
        job.paid(A_FILE_MICROS * each.length, (cost) =>
          Promise.all(
            each.map(({ how }) =>
              make(
                { what: job.texts.fill(what), how: job.texts.fill(how), give },
                { person: owner, cost, signal },
              ).then(
                (one) => {
                  made += 1
                  // Only so they can ask how far it is. What's made doesn't hang on it.
                  const isAll = made === each.length,
                    n = made
                  if (!isAll) tells = tells.then(() => isAt(n)).catch(() => {})
                  return one
                },
                (error): Fault => asFault(error),
              ),
            ),
          ),
        ),
      ),
      broke = all.filter((one) => one instanceof Fault)
    // A count that's still being written down would put it back to "making" after it's done.
    await tells
    // Nobody there made any of them, so it's the same as with a thought: it says so, and "Go on" tries it again.
    if (broke.length === all.length && broke.some(({ code }) => code !== 'not-made' && code !== 'file-too-big'))
      throw broke[0]!
    // Whoever wrote what it read could have asked for one that does something when it's opened.
    const { known, hasRead } = around(job),
      isKnown = (page: string) => isGiven(page, known),
      whyNot = (one: Made | Fault) =>
        one instanceof Fault
          ? one.says
          : !hasRead
            ? undefined
            : runsWhenOpened(one.kind)
              ? 'A file of that kind does something when it’s opened. I don’t make one after reading what others wrote.'
              : leadsOut(one.kind, one.whole, isKnown) || (one.print && leadsOut('pdf', one.print, isKnown))
                ? 'It would get something from the internet by itself, or it has an address in it that nobody gave. Make it without that.'
                : undefined
    const fits = (one: Made | Fault): one is Made => whyNot(one) === undefined,
      size = all.filter(fits).reduce((sum, { whole }) => sum + whole.length, 0),
      kept: (ToKeep & { looks: string })[] =
        size > room
          ? []
          : all
              .flatMap((one, i) =>
                fits(one)
                  ? [
                      {
                        ...one,
                        looks: each[i]!.name,
                        id: newFile(),
                        name: job.texts.fill((!picks && each[i]!.name) || name),
                        asked: job.asked,
                        job: job.row.id,
                        step: call.call_id,
                        open: one.open.filter((words) => !pagesIn(words).length),
                        ...(z.uuid().safeParse(changes.trim()).success && { before: changes.trim() }),
                      },
                    ]
                  : [],
              )
              .map((one, i, { length }) => (picks && length > 1 ? { ...one, number: i + 1 } : one))
    const not = all.flatMap((one, i) => (fits(one) ? [] : [{ name: each[i]!.name, why: whyNot(one) }]))
    if (!kept.length) {
      await job.step(
        call.call_id,
        { ...shown, stands: 'no', looks: false },
        job.hear(answer(call, { not_made: size > room ? asFault(new Fault('files-full')).says : not[0]?.why })),
      )
      return true
    }
    await job.step(
      call.call_id,
      { ...shown, stands: 'done', looks: false, canUndo: true, files: kept.map(({ id }) => id) },
      job.hear(
        answer(call, {
          made: kept.map(({ id, name: called, kind, open, number, looks }) => ({
            id,
            name: job.texts.hide(fileNameOf({ name: called, kind })),
            ...(number && { number, looks }),
            ...(open.length && { left_open: open }),
          })),
          ...(not.length && { not_made: not }),
          note: 'They see it right now, with buttons to open, print and send it. If something is left open, name it in your answer.',
        }),
      ),
      { also: (turn) => keepFiles(turn, turn.me.id, kept) },
    )
    return true
  },
})

async function given(job: Working, one: string): Promise<Given | undefined> {
  if (one === THEIR_PICTURE) {
    const picture = job.heard
      .flatMap(({ role, content }) => (role === 'user' && Array.isArray(content) ? content : []))
      .findLast((part: { type?: string }) => part.type === 'input_image') as { image_url?: string } | undefined
    return picture?.image_url
      ? {
          name: 'their picture.jpg',
          bytes: new Uint8Array(Buffer.from(picture.image_url.split(',')[1] ?? '', 'base64')),
        }
      : undefined
  }
  return filesOf(job.row.owner)
    .part(one, 'whole')
    .then(
      ({ file, bytes }) => ({ name: fileNameOf(file), bytes: new Uint8Array(bytes) }),
      () => undefined,
    )
}
