// The files on their computer, pretended: two cards for Mom, a CV in three places, and a Mac that lets Kakite look or doesn't.
import type { FilesHere, FindsFiles, FoundFile, Opens } from '@kakite/core/files/found'
import { drawnAs } from './papers.ts'
import blue from './pictures/cake-blue.svg?url'
import cake from './pictures/cake.svg?url'
import flowers from './pictures/flowers.svg?url'
import type { Facts } from './facts.ts'

const LOOKS: Record<string, string> = { desktop: blue, downloads: cake, card: flowers, cv: cake, 'cv-old': flowers },
  A4 = { wide: 680, high: 880 },
  TAKES_MS = 350
export const onDisk = (
  id: string,
  name: string,
  folder: string,
  at: string,
  more: Partial<FoundFile> = {},
): FoundFile => ({
  id,
  name,
  kind: 'pdf',
  folder,
  at,
  ...more,
})
/** The prototype's two. */
export const MOMS = [
  onDisk('desktop', 'Mom’s card', 'Desktop', '2026-12-30T16:20:00', { isChanged: true }),
  onDisk('downloads', 'Mom’s card', 'Downloads', '2026-12-03T10:00:00'),
]
export const CV = onDisk('cv', 'CV', 'Documents', '2026-12-28T09:12:00')
type Answers = {
  here?: FilesHere
  /** This Mac hasn't asked them yet. */ asks?: true
  opens?: Opens
}
/** What this Mac says when somebody asks for a file by its name. */
export const disk = ({ here = { files: [] }, asks, opens = 'opened' }: Answers): Pick<Facts, 'mac'> => {
  let isAsked = !asks
  const answers: { [Name in keyof FindsFiles]: (...with_: never[]) => unknown } = {
    may: () => (isAsked ? 'yes' : 'asks'),
    async look() {
      await new Promise((later) => {
        setTimeout(later, isAsked ? TAKES_MS : TAKES_MS * 8)
      })
      isAsked = true
      return here
    },
    looks: async (id: string) => (LOOKS[id] ? (await drawnAs(LOOKS[id], A4)).arrayBuffer() : null),
    open: () => opens,
    show: () => undefined,
    allow: () => undefined,
  }
  return {
    mac: {
      here: () => ({ cursor: 'nowhere', app: 'Mail', target: 'Mail' }),
      finds: (name, with_) => answers[name](...(with_ as never[])),
      fileIsAt: () => opens,
      fileNow: () => 'gone',
    },
  }
}
