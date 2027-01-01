// Two accounts by mistake, like one with Google and one with a code by email. They show that the other one is theirs the way they'd sign in to it, see what's in it, and then it's one.
import { and, count, eq, inArray, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { Fault, FROM_SIGN_IN } from '@kakite/core/faults'
import type { InOther } from '@kakite/core/me'
import type { Kind } from '@kakite/core/kept/thing'
import { db } from './db/index.ts'
import { connected, files, jobs, joined, people, shared, talkLinks, things } from './db/schema.ts'
import type { Auth, Who } from './people.ts'
import { bringTogether } from './things.ts'

export const OtherAsked = z.strictObject({
  email: z.email().max(320),
  code: z.string().max(12),
  join: z.literal(true).optional(),
})
type Asked = z.infer<typeof OtherAsked>
type Asker = Pick<Who, 'id' | 'guest' | 'email'>

const codeOf = (error: unknown) => FROM_SIGN_IN[(error as { body?: { code?: string } }).body?.code ?? '']
/** The other account, once they've typed the code that went to its address. The library counts wrong tries, five for each code. */
async function provenOther(auth: Auth, who: Asker, email: string, code: string) {
  if (who.guest) throw new Fault('sign-in-first')
  if (email === who.email.toLowerCase()) throw new Fault('same-account')
  try {
    await auth.api.checkVerificationOTP({ body: { email, type: 'sign-in', otp: code } })
  } catch (error) {
    const wrong = codeOf(error)
    if (wrong) throw new Fault(wrong)
    if ((error as { body?: { code?: string } }).body?.code !== 'USER_NOT_FOUND') throw error
    // Only said to whoever reads the emails of that address.
    const [its] = await db().select({ now: joined.now }).from(joined).where(eq(joined.email, email))
    throw new Fault(its?.now === who.id ? 'same-account' : 'no-account-there')
  }
  const [other] = await db()
    .select({ id: people.id })
    .from(people)
    .where(and(eq(people.email, email), eq(people.isAnonymous, false)))
  if (!other) throw new Fault('no-account-there')
  return other.id
}

const NOTHING: InOther = { kinds: {}, files: 0, apps: 0, jobs: 0 }
async function whatsIn(owner: string, person: string): Promise<InOther> {
  const many = (table: typeof files | typeof connected | typeof jobs) =>
    db()
      .select({ all: count() })
      .from(table)
      .where(and(eq(table.owner, owner), eq(table.gone, false)))
      .then(([row]) => row?.all ?? 0)
  const kinds = await db()
    .select({ kind: things.kind, all: count() })
    .from(things)
    .where(and(eq(things.owner, owner), eq(things.gone, false)))
    .groupBy(things.kind)
  // Only one link to a talk can be open, and the older one ends. Somebody may be in it, so they hear that first.
  const open = new Set(
    (
      await db()
        .select({ owner: talkLinks.owner })
        .from(talkLinks)
        .where(and(inArray(talkLinks.owner, [owner, person]), isNull(talkLinks.endedAt)))
    ).map((one) => one.owner),
  )
  const [gave] = await db()
      .select({ all: count() })
      .from(shared)
      .where(and(eq(shared.owner, owner), isNull(shared.goneAt))),
    links = (gave?.all ?? 0) + (open.has(owner) ? 1 : 0)
  return {
    ...(links && { links }),
    ...(open.size > 1 && { endsLink: true }),
    kinds: Object.fromEntries(kinds.map(({ kind, all }) => [kind, all])) as Partial<Record<Kind, number>>,
    files: await many(files),
    apps: await many(connected),
    jobs: await many(jobs),
  }
}

/** Pressed twice at the same moment, it happens once. While the first one looks at the code, the code isn't there for the second. */
const joining = new Map<string, Promise<InOther>>()
/** What's in it. With `join`, it's all in this one from now on, and both addresses open it. */
export function otherAccount(auth: Auth, who: Asker, asked: Asked): Promise<InOther> {
  if (!asked.join) return lookedInto(auth, who, asked)
  const same = JSON.stringify([who.id, who.guest, asked.email, asked.code]),
    now = joining.get(same)
  if (now) return now
  const its = lookedInto(auth, who, asked).finally(() => joining.delete(same))
  joining.set(same, its)
  return its
}

async function lookedInto(auth: Auth, who: Asker, { email: typed, code, join }: Asked): Promise<InOther> {
  const email = typed.trim().toLowerCase()
  // The answer got lost, and they press it once more: they are one already.
  const areOne = async () =>
    Boolean(join) &&
    !who.guest &&
    (await db().select({ now: joined.now }).from(joined).where(eq(joined.email, email)))[0]?.now === who.id
  if (await areOne()) return NOTHING
  try {
    const other = await provenOther(auth, who, email, code),
      has = await whatsIn(other, who.id)
    if (join) await bringTogether(other, who.id)
    return has
  } catch (error) {
    if (await areOne()) return NOTHING
    throw error
  }
}
