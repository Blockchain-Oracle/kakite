// What somebody attached to an email: found in their mailbox, brought here for a day, and its first page drawn on this very device. Its name stands there at once, and nothing waits for the sentence about what's in it.
import type { Paper, PaperKind, Papers, ToPaper, ToPapers } from '@kakite/core/inbox/papers'
import { asFault, type FaultCode } from '@kakite/core/faults'
import { addressOf, fileNameOf, type MadeFile } from '@kakite/core/kept/file'
import { firstPageOf, type FirstPage } from '@kakite/core/kept/first-page'
import { bareName } from '@kakite/core/kept/thing'
import { looksEnglish } from '@kakite/core/signing/shorter'
import { isShort, partsOf } from '@kakite/core/signing/to-sign'
import { newStore, type Store } from '@kakite/core/store'
import { ask } from './ask.ts'
import { device } from './device.ts'
import type { Engine } from './engine.ts'
import { bytesOf, TAKES_MS } from './files.ts'
import { newLooks, WITHIN_MS, type Looks } from './looks.ts'

export type PapersLooks = Looks<Papers> & {
  kind: PaperKind
  /** What they're called. Without it, it's whoever stands on the email. */ by: string | undefined
  /** As they said it. Nothing, when it's about the email that lies open. */ said: string | undefined
}
export type PaperNow = {
  /** It's here. */ file?: MadeFile
  /** Where its first page lies on this page, as long as that's open. */ looks?: string | undefined
  pages?: number | undefined
  /** Everything that's written in it. */ words?: string | undefined
  /** It was opened, so either the words are known, or there's none that can be read from here. */ isRead?: true
  /** What it says, in one sentence. */ says?: string
  /** Why it didn't come. */ why?: string | undefined
}
export type Brought = {
  now: Store<PaperNow>
  /** They have only this one in front of them, so what's in it is said too. */ reads: () => void
  again: () => void
}

/** The usual sentences are about something they wrote or made. */
export const NOT_NOW = 'I can’t bring it here right now.'
const WHY: Partial<Record<FaultCode, string>> = {
  broke: NOT_NOW,
  'apps-down': NOT_NOW,
  'not-yours': 'It isn’t there any more.',
  'file-too-big': 'It’s too big to bring here.',
}
const asks = <T>(body: ToPapers | ToPaper, as: string) =>
  ask<T>('/api/apps/inbox', { method: 'POST', as, body, within: WITHIN_MS })
/** Its first sentence. Its name stands above it already. */
const firstOf = (all: string, name: string) => partsOf(all).find((one) => bareName(one.says) !== bareName(name))?.says

export function newPapers(engine: Engine) {
  const { lookIn, whoAsks } = newLooks<Papers>(engine)
  /** Shown again, it isn't fetched again. Whoever sits here next finds none of them. */
  const brought = new Map<string, Brought>(),
    drawn = new Set<string>()
  engine.me.whenLeft(() => {
    for (const one of drawn) URL.revokeObjectURL(one)
    drawn.clear()
    brought.clear()
  })

  function comes(at: string, paper: Paper, asked: string): Brought {
    const { message, part, id, name } = paper
    const now = newStore<PaperNow>({}),
      hereStill = engine.me.whileHere(),
      put = (more: PaperNow) => {
        if (hereStill()) now.set({ ...now.now(), ...more })
      }
    async function fetches() {
      try {
        const person = await whoAsks(),
          { files } = await asks<{ files: MadeFile[] }>(
            { do: 'paper', at, message, part, id, name: fileNameOf(paper), asked },
            person,
          ),
          [file] = files
        if (!file || !hereStill()) return
        engine.things.putNews(person, { files })
        put({ file })
        const { picture, pages, words } = await opens(file)
        if (!hereStill()) return
        const looks = picture && URL.createObjectURL(picture)
        if (looks) drawn.add(looks)
        put({ looks, pages, words, isRead: true })
        // For its page in Library, and for their other devices. Here it stands already.
        if (!file.picture && (picture || pages)) void keeps(person, file, { picture, pages } as FirstPage)
      } catch (error) {
        const fault = asFault(error)
        put({ why: WHY[fault.code] ?? fault.says })
      }
    }
    async function keeps(person: string, { id: its }: MadeFile, { picture, pages }: FirstPage) {
      const all = new FormData()
      if (picture) all.set('picture', picture)
      if (pages) all.set('pages', String(pages))
      const kept = await ask<{ files: MadeFile[] }>(`${addressOf(its)}?part=picture`, {
        method: 'PUT',
        as: person,
        file: all,
        within: TAKES_MS,
      }).catch(() => undefined)
      if (kept && hereStill()) engine.things.putNews(person, kept)
    }
    async function says() {
      const { words, says: had } = now.now()
      if (!words || had) return
      const isPlain = looksEnglish(words) && isShort(partsOf(words)),
        // A "not" that got lost would say the opposite, so then nothing is said.
        made = isPlain ? undefined : await engine.signs.shorten({ words, whole: false }).catch(() => undefined),
        one = isPlain
          ? firstOf(words, name)
          : made && !made.lostNot && !made.tried
            ? firstOf(made.words, name)
            : undefined
      if (one) put({ says: one })
    }
    let comesNow = fetches(),
      isWanted = false
    const reads = () => {
      if (isWanted) return
      isWanted = true
      void comesNow.then(says)
    }
    return {
      now,
      reads,
      again() {
        put({ why: undefined })
        comesNow = fetches()
        isWanted = false
        reads()
      },
    }
  }

  return {
    /** The newest email from them with something like that in it, in each of their mailboxes. */
    look: (
      of: ToPapers['of'],
      kind: PaperKind,
      where: readonly string[],
      called: Pick<PapersLooks, 'by' | 'said'>,
    ): PapersLooks => ({
      ...lookIn(
        where,
        async (at) => {
          const { papers } = await asks<{ papers: Omit<Papers, 'at'> | null }>(
            { do: 'papers', at, kind, of },
            await whoAsks(),
          )
          return { found: papers?.all.length ? [{ ...papers, at }] : [] }
        },
        (all) => all.toSorted((a, b) => b.when.localeCompare(a.when)),
      ),
      kind,
      ...called,
    }),
    bring(at: string, paper: Paper, asked: string): Brought {
      const key = [at, paper.message, paper.part].join(' '),
        its = brought.get(key) ?? comes(at, paper, asked)
      brought.set(key, its)
      return its
    },
  }
}

/** How it looks and what it says. A kind that only its own app can show is drawn by the Mac, and a browser shows its letters. */
async function opens(file: MadeFile): Promise<FirstPage> {
  const bytes = await (await bytesOf(file)).arrayBuffer().catch(() => undefined)
  if (!bytes) return {}
  const first = await firstPageOf(bytes.slice(0), file.kind).catch((): FirstPage => ({}))
  if (first.picture) return first
  const { id, name, kind } = file,
    looks = await device()
      .files?.looks({ id, name, kind, bytes })
      .catch(() => null)
  return { ...first, ...(looks && { picture: new Blob([looks], { type: 'image/jpeg' }) }) }
}
