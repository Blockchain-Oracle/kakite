// The one way to the files that were made for somebody. Everything asked here is asked for one owner. Only this file knows where the bytes lie, so they can move to a bigger place later.
import { Fault } from '@kakite/core/faults'
import {
  BY_THEM,
  cleanName,
  MOST_FILE_BYTES,
  MOST_FILES_BYTES,
  wholeOf,
  type MadeFile,
  type PartOfAFile,
  type ToFiles,
} from '@kakite/core/kept/file'
import { and, desc, eq, gt, inArray, isNull, lt, or, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { z } from 'zod'
import { db } from './db/index.ts'
import { fileBytes, files } from './db/schema.ts'
import { inTurn, type Turn } from './kept/jobs.ts'
import { nowOf } from './turn.ts'
import { looksOf, type Made } from './making.ts'

export type FileRow = typeof files.$inferSelect
export const asFile = ({
  id,
  n,
  name,
  kind,
  size,
  asked,
  open,
  job,
  step,
  number,
  picked,
  before,
  wide,
  high,
  prints,
  pages,
  outOf,
  until,
  madeAt,
  gone,
}: FileRow): MadeFile => ({
  id,
  n,
  name: gone ? '' : name,
  kind,
  size,
  asked: gone ? '' : asked,
  open: gone ? [] : open,
  job,
  step,
  ...(number !== null && { number }),
  ...(picked && { picked }),
  ...(before && { before }),
  ...(wide && high && { picture: { wide, high } }),
  ...(prints && { prints }),
  ...(pages && { pages }),
  ...(outOf && { outOf }),
  ...(until && { until: until.toISOString() }),
  madeAt: madeAt.toISOString(),
  ...(gone && { gone }),
})

/** What came out of an app is over after its day, also when nobody has cleared it away yet. */
const theirs = (person: string) =>
  and(eq(files.owner, nowOf(person)), eq(files.gone, false), or(isNull(files.until), gt(files.until, new Date())))
const theBytes = { whole: fileBytes.whole, picture: fileBytes.picture, print: fileBytes.print } as const

export const filesOf = (whose: string) => ({
  async do(asked: ToFiles): Promise<MadeFile[]> {
    return inTurn(whose, async ({ me: { id: person }, tx, next }) => {
      const [row] = await tx
        .select()
        .from(files)
        .where(and(eq(files.id, asked.id), eq(files.owner, person)))
      if (!row) throw new Fault('not-yours')
      const set = async (id: string, to: Partial<FileRow>) =>
        asFile(
          (
            await tx
              .update(files)
              .set({ ...to, n: next() })
              .where(eq(files.id, id))
              .returning()
          )[0]!,
        )
      const each = async (which: string[], to: Partial<FileRow>) => {
        const done = []
        for (const id of which) done.push(await set(id, to))
        return done
      }
      if (asked.do === 'bring back') {
        const gone = row.goneAt
          ? await tx
              .select({ id: files.id })
              .from(files)
              .innerJoin(fileBytes, eq(fileBytes.id, files.id))
              .where(and(eq(files.owner, person), eq(files.goneAt, row.goneAt)))
          : []
        return gone.length
          ? each(
              gone.map(({ id }) => id),
              { gone: false, goneAt: null },
            )
          : [asFile(row)]
      }
      if (row.gone) return [asFile(row)]
      if (asked.do === 'keep') return [row.until ? await set(row.id, { until: null }) : asFile(row)]
      if (asked.do === 'as before') return [await set(row.id, { gone: true, goneAt: new Date() })]
      if (asked.do === 'drop')
        return each(
          wholeOf(asFile(row), (await tx.select().from(files).where(theirs(person))).map(asFile)).map(({ id }) => id),
          { gone: true, goneAt: new Date() },
        )
      if (row.number === null) return [asFile(row)]
      return pickIt({ tx, next }, person, row.id)
    })
  },
  /** The bytes of one, with its name and kind. */
  async part(id: string, part: PartOfAFile): Promise<{ file: MadeFile; bytes: Buffer }> {
    if (!z.uuid().safeParse(id).success) throw new Fault('not-yours')
    const [row] = await db()
      .select({ file: files, bytes: theBytes[part] })
      .from(files)
      .innerJoin(fileBytes, eq(fileBytes.id, files.id))
      .where(and(eq(files.id, id), theirs(whose)))
    if (!row?.bytes) throw new Fault('not-yours')
    return { file: asFile(row.file), bytes: row.bytes }
  },
  /** They changed it themselves, in its own app. So that's the newest version, and the one before is still there. `as`: its name, so asked twice it's there once. */
  async changed(id: string, as: string, whole: Buffer, picture?: Buffer): Promise<MadeFile[]> {
    if (whole.length > MOST_FILE_BYTES) throw new Fault('file-too-big')
    return inTurn(whose, async ({ me: { id: person }, tx, next }) => {
      const [was, there] = [id, as].map((one) =>
          tx
            .select()
            .from(files)
            .where(and(eq(files.id, one), theirs(whose))),
        ),
        [row] = await was!,
        [done] = await there!
      if (done) return [asFile(done)]
      if (!row || !whole.length) throw new Fault('not-yours')
      const [same] = await tx
        .select({ file: files })
        .from(files)
        .innerJoin(fileBytes, eq(fileBytes.id, files.id))
        .where(
          and(
            theirs(whose),
            eq(files.before, id),
            eq(files.step, BY_THEM),
            eq(files.size, whole.length),
            eq(fileBytes.whole, whole),
          ),
        )
        .limit(1)
      if (same) return [asFile(same.file)]
      // Looked at while nobody else can add something. Two at once would both find the same room.
      if (whole.length + (picture?.length ?? 0) > (await roomFor(tx, person))) throw new Fault('files-full')
      const { name, kind, asked, job, outOf, until } = row
      // What was still open in there they may have filled in, so nothing is said about it.
      await keepFiles({ tx, next }, person, [
        {
          id: as,
          name,
          kind,
          whole,
          open: [],
          asked,
          job,
          step: BY_THEM,
          before: id,
          ...(picture && looksOf(picture)),
          ...(outOf && { outOf }),
          ...(until && { until }),
        },
      ])
      return (
        await tx
          .select()
          .from(files)
          .where(and(eq(files.id, as), theirs(whose)))
      ).map(asFile)
    })
  },
  /** What was attached somewhere. Asked for once more it's the same one, and its day begins again. `made`: it just came, and it's kept unless somebody was quicker. */
  async attached(step: string, until: Date, made?: ToKeep): Promise<MadeFile | undefined> {
    return inTurn(whose, async ({ me: { id: person }, tx, next }) => {
      const [there] = await tx
        .select()
        .from(files)
        .where(and(theirs(person), eq(files.step, step)))
        .limit(1)
      if (!there && !made) return undefined
      if (!there) await keepFiles({ tx, next }, person, [made!])
      const id = there?.id ?? made!.id,
        its = eq(files.id, id)
      const [row] = there?.until
        ? await tx.update(files).set({ until, n: next() }).where(its).returning()
        : await tx.select().from(files).where(its)
      return asFile(row!)
    })
  },
  /** Nobody here can draw it, so a device of theirs did, and says how many pages it has. Only once. */
  async drawn(id: string, { picture, pages }: { picture?: Buffer | undefined; pages?: number | undefined }) {
    return inTurn(whose, async ({ me: { id: person }, tx, next }) => {
      const its = eq(files.id, id),
        [row] = await tx
          .select()
          .from(files)
          .where(and(its, theirs(person)))
      if (!row) throw new Fault('not-yours')
      const looks =
        picture && !row.wide && picture.length <= (await roomFor(tx, person)) ? looksOf(picture).picture : undefined
      if (looks) await tx.update(fileBytes).set({ picture: looks.bytes }).where(eq(fileBytes.id, id))
      const to = { ...(looks && { wide: looks.wide, high: looks.high }), ...(pages && !row.pages && { pages }) }
      if (!Object.keys(to).length) return [asFile(row)]
      return (
        await tx
          .update(files)
          .set({ ...to, n: next() })
          .where(its)
          .returning()
      ).map(asFile)
    })
  },
  /** Those of one job, exactly these, or the newest of all. */
  async some({ job, ids, most }: { job?: string; ids?: string[]; most: number }) {
    return (
      await db()
        .select()
        .from(files)
        .where(and(theirs(whose), ...(job ? [eq(files.job, job)] : []), ...(ids ? [inArray(files.id, ids)] : [])))
        .orderBy(desc(files.madeAt))
        .limit(most)
    ).map(asFile)
  },
  /** How much more fits. What was thrown away a moment ago can still come back, so it counts. */
  room: () => roomFor(db(), whose),
})

async function roomFor(where: Pick<Turn['tx'], 'select'>, person: string) {
  const [row] = await where
    .select({
      size: sql<number>`coalesce(sum(${files.size} + coalesce(length(${fileBytes.picture}), 0) + coalesce(length(${fileBytes.print}), 0)), 0)::float8`,
    })
    .from(files)
    .innerJoin(fileBytes, eq(fileBytes.id, files.id))
    .where(eq(files.owner, nowOf(person)))
  return MOST_FILES_BYTES - (row?.size ?? 0)
}

/** This one of several, and no other. */
async function pickIt({ tx, next }: Pick<Turn, 'tx' | 'next'>, owner: string, id: string): Promise<MadeFile[]> {
  const [row] = await tx
    .select()
    .from(files)
    .where(and(eq(files.id, id), theirs(owner)))
  if (!row || row.number === null) return []
  const wrong = await tx
      .select({ id: files.id, picked: files.picked })
      .from(files)
      .where(
        and(
          eq(files.job, row.job),
          eq(files.step, row.step),
          theirs(owner),
          sql`${files.picked} is distinct from (${files.id} = ${id})`,
        ),
      ),
    done = []
  for (const one of wrong)
    done.push(
      asFile(
        (
          await tx
            .update(files)
            .set({ picked: one.id === id, n: next() })
            .where(eq(files.id, one.id))
            .returning()
        )[0]!,
      ),
    )
  return done.length ? done : [asFile(row)]
}

export type ToKeep = Made & {
  id: string
  name: string
  asked: string
  job: string
  step: string
  number?: number
  before?: string
  outOf?: string
  until?: Date
}
/** Saved in the same step as whatever says that they're there. So after Stop nothing is. */
export async function keepFiles({ tx, next }: Pick<Turn, 'tx' | 'next'>, owner: string, made: ToKeep[]) {
  // A new version of one they could pick from: so that's the one they want.
  for (const { before } of made) if (before) await pickIt({ tx, next }, owner, before)
  for (const { id, name, kind, whole, picture, print, open, asked, job, step, number, before, outOf, until } of made) {
    await tx.insert(files).values({
      id,
      owner,
      n: next(),
      name: cleanName(name),
      kind,
      size: whole.length,
      asked,
      open,
      job,
      step,
      ...(number !== undefined && { number }),
      ...(before && { before }),
      ...(outOf && { outOf }),
      ...(until && { until }),
      ...(picture && { wide: picture.wide, high: picture.high }),
      prints: Boolean(print),
    })
    await tx
      .insert(fileBytes)
      .values({ id, whole, ...(picture && { picture: picture.bytes }), ...(print && { print }) })
  }
}
export const newFile = () => newId()
/** Undo. The one it took the place of is there again by itself. */
export async function dropFiles({ tx, next }: Pick<Turn, 'tx' | 'next'>, owner: string, which: string[]) {
  const all = which.length
    ? await tx
        .select({ id: files.id })
        .from(files)
        .where(and(inArray(files.id, which), theirs(owner)))
    : []
  for (const { id } of all)
    await tx.update(files).set({ gone: true, goneAt: new Date(), n: next() }).where(eq(files.id, id))
}

const COMES_BACK_WITHIN = '1 day'
/** What's left of one that nobody brings back any more. Its bytes go too. */
export const FORGOTTEN_FILE = { gone: true, name: '', asked: '', open: [] as string[] }
/** Thrown away a day ago, so nobody brings it back any more. The empty row stays, so that their other devices hear about it. */
export async function forgetFiles() {
  // What was taken out of an app only for what they asked. Its day is over, and nobody brings it back.
  const over = await db()
    .select({ id: files.id, owner: files.owner })
    .from(files)
    .where(and(eq(files.gone, false), lt(files.until, new Date())))
  for (const { id, owner } of over)
    await inTurn(owner, async ({ tx, next }) => {
      await tx
        .update(files)
        .set({ gone: true, goneAt: new Date(0), name: '', asked: '', n: next() })
        .where(and(eq(files.id, id), eq(files.owner, owner), lt(files.until, new Date())))
    }).catch(() => {}) // Signed in meanwhile, or gone. The next look finds it.
  const old = db()
    .select({ id: files.id })
    .from(files)
    .where(and(eq(files.gone, true), lt(files.goneAt, sql`now() - ${COMES_BACK_WITHIN}::interval`)))
  await db().delete(fileBytes).where(inArray(fileBytes.id, old))
  await db()
    .update(files)
    .set(FORGOTTEN_FILE)
    .where(
      and(
        eq(files.gone, true),
        lt(files.goneAt, sql`now() - ${COMES_BACK_WITHIN}::interval`),
        sql`${files.name} <> ''`,
      ),
    )
}
