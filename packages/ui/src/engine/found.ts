// "Open my CV.": looked for among what Kakite made, and on their computer where that's allowed. One of that name opens at once, and of several they pick by how it looks.
import { toFindIn } from '@kakite/core/deeds/file'
import type { With } from '@kakite/core/deeds/index'
import { GET_IT } from '@kakite/core/device/mac-app'
import {
  ASKS_ONCE,
  asTheySayIt,
  CANT_LOOK,
  filesMeant,
  MOST_FILES_BESIDE,
  saysNoFile,
  saysWhere,
  saysWhichFile,
  type Candidate,
  type FileKind,
  type FilesHere,
  type FoundFile,
  type Opens,
  type ToFind,
} from '@kakite/core/files/found'
import { isPicture, shownOf, wholeOf, type MadeFile } from '@kakite/core/kept/file'
import { addressOf } from '@kakite/core/places'
import { device } from './device.ts'
import type { Engine } from './engine.ts'
import { openFile, opensHere } from './files.ts'
import { NOT_NOW } from './papers.ts'
import type { Shows, Way } from './say.ts'

/** Several that are called like it, each with its first page. */
export type WhichFile = {
  asks: string
  files: readonly FoundFile[]
  /** That many more. */ more: number
  pick: (file: FoundFile) => void
}
type Here = {
  shows: Shows
  /** It was no file after all. */ otherwise: () => void
  /** It's open, and they can go back to where they were. */ did: (says: string) => void
}

const RUNS_ITSELF = 'This kind does something by itself when it’s opened. So here’s where it lies, and you open it.',
  NOT_ANY_MORE = 'It isn’t there any more.',
  LIBRARY = 'Library'
export const GET_KAKITE: Way = {
  says: 'Get Kakite',
  does: () => void window.open(GET_IT, '_blank', 'noopener'),
  isMain: true,
}
const isOfKind: Partial<Record<FileKind, (kind: string) => boolean>> = {
  any: () => true,
  pdf: (kind) => kind === 'pdf',
  document: (kind) => ['pdf', 'docx', 'doc', 'txt', 'md', 'rtf', 'odt'].includes(kind),
  picture: isPicture,
  table: (kind) => ['xlsx', 'xls', 'csv', 'ods'].includes(kind),
  slides: (kind) => ['pptx', 'ppt', 'odp'].includes(kind),
}

/** From several on, they see them. */
export const whichOf = (files: readonly FoundFile[], asks: string, pick: (file: FoundFile) => void): WhichFile => ({
  asks,
  files: files.slice(0, MOST_FILES_BESIDE),
  more: Math.max(0, files.length - MOST_FILES_BESIDE),
  pick,
})

const inLibrary = ({ kind, in: place }: ToFind, made: MadeFile[]): Candidate[] =>
  place
    ? []
    : shownOf(made)
        .filter((file) => isOfKind[kind]?.(file.kind))
        .map(({ id, name, kind: its, madeAt }) => ({ id, name, kind: its, folder: LIBRARY, at: madeAt, ours: id }))
/** What there's to say about it when it didn't open. */
export const saysOpens = (came: Opens) =>
  came === 'opened' ? undefined : came === 'shown' ? RUNS_ITSELF : NOT_ANY_MORE

export function newFound(engine: Engine) {
  async function open(file: FoundFile, { shows, did }: Here) {
    const made = engine.things.filesNow().find(({ id }) => id === file.id)
    try {
      if (made && !opensHere()) {
        // A browser only opens something right after a press, so it's shown on its own page.
        engine.deeds.goTo(addressOf('library', made.id))
        return says('opened', file.name)
      }
      const came = made ? await openFile(made) : await device().finds!.open(file.id)
      if (typeof came === 'object')
        return shows.file(whichOf(came.among, saysWhichFile(file.name, true), (one) => void itsThis(made!.id, one)))
      says(came, file.name)
    } catch {
      shows.tells(made ? NOT_NOW : NOT_ANY_MORE)
    }
    function says(came: Opens, name: string) {
      const why = saysOpens(came)
      if (why) shows.tells(why)
      else did(`“${name}” is open`)
    }
    async function itsThis(id: string, one: FoundFile) {
      says(await isAt(id, one), one.name)
    }
  }
  /** It was moved, and they said which one it is now. */
  async function isAt(id: string, one: FoundFile) {
    const came = await device()
      .files!.isAt(id, one.id)
      .catch((): Opens => 'gone')
    await engine.asks.invalidateQueries({ queryKey: engine.questions.fileNow(id).queryKey })
    return came
  }
  function tellsWhere(file: FoundFile, here: Here) {
    const { finds } = device(),
      isThere = finds && !engine.things.filesNow().some(({ id }) => id === file.id)
    here.shows.asks(saysWhere(file), [
      { says: 'Open', does: () => void open(file, here), isMain: true },
      ...(isThere ? [{ says: 'Show in Finder', does: () => void finds.show(file.id) }] : []),
    ])
  }
  function tellsNone(of: With<'file'>, { shows }: Here, isShut: boolean) {
    const { finds } = device()
    if (finds)
      return isShut
        ? shows.tells(CANT_LOOK, { says: 'Let me look', does: finds.allow, isMain: true })
        : shows.tells(saysNoFile(of))
    if (engine.deeds.now().macWould) shows.tells('A web page can’t look on your computer. The Mac app can.', GET_KAKITE)
    else shows.tells('I can’t look on your computer from here.')
  }

  return {
    async find(of: With<'file'>, words: string, here: Here) {
      const { finds } = device(),
        asked = toFindIn(of),
        made = engine.things.filesNow()
      if (finds && (await finds.may()) === 'asks') here.shows.tells(ASKS_ONCE)
      const there: FilesHere = (await finds?.look(asked).catch(() => undefined)) ?? { files: [] },
        // The one they opened from here lies on their computer too, and it's still one.
        isThere = new Set(there.files.map(({ ours }) => ours)),
        ours = inLibrary(asked, made).filter(
          ({ id }) =>
            !wholeOf(
              made.find((file) => file.id === id)!,
              made,
            ).some((file) => isThere.has(file.id)),
        ),
        all = filesMeant([...there.files, ...ours], asked),
        [first] = all
      if (!first) return of.isSure ? tellsNone(of, here, Boolean(there.isShut)) : here.otherwise()
      const pick = (file: FoundFile) => (of.wants === 'open' ? void open(file, here) : tellsWhere(file, here))
      if (all.length === 1) return pick(first)
      here.shows.file(whichOf(all, saysWhichFile(asTheySayIt(words, of.name)), pick))
    },
    isAt,
  }
}
