// What lies attached in their Gmail, pretended: a letter about the rent, photos, and what comes of asking for one.
import type { Paper, Papers } from '@kakite/core/inbox/papers'
import type { Fault } from '@kakite/core/faults'
import type { MadeFile } from '@kakite/core/kept/file'
import { ago, type Facts } from './facts.ts'
import { GMAIL } from './inbox.ts'
import cake from './pictures/cake.svg?url'
import flowers from './pictures/flowers.svg?url'
import rent from './pictures/rent.pdf?url'

const LOOKS_MS = 1_200,
  LINK = 'https://mail.google.com/mail/u/0/#all/rent',
  A_PHOTO = { wide: 1_200, high: 900 }
export const paper = (id: string, name: string, kind: string, size = 48_000): Paper => ({
  message: 'rent',
  part: id,
  id,
  name,
  kind,
  size,
})
export const RENT = paper('1', 'Rent for 2027', 'pdf'),
  LETTER = paper('2', 'House rules', 'docx'),
  SHEET = paper('3', 'What it costs', 'xlsx'),
  FLOWERS = paper('4', 'IMG_2034', 'jpg'),
  CAKE = paper('5', 'IMG_2035', 'jpg'),
  BIG = paper('6', 'The whole house', 'mov', 84_000_000)
export const from = (name: string, ...all: Paper[]): Omit<Papers, 'at'> => ({
  by: { name, address: 'somebody@example.com' },
  when: ago(60 * 5),
  link: LINK,
  all,
})

type Size = { wide: number; high: number }
/** A drawing as a picture with dots, the way a Mac gives the first page of something. `at`: where on it the drawing lies. */
export async function drawnAs(
  of: string,
  { wide, high }: Size,
  [x, y, w, h]: readonly [number, number, number, number] = [0, 0, wide, high],
) {
  const picture = new Image()
  picture.src = of
  await picture.decode()
  const canvas = document.createElement('canvas')
  canvas.width = wide
  canvas.height = high
  const its = canvas.getContext('2d')!
  its.fillStyle = '#e9dcc9'
  its.fillRect(0, 0, wide, high)
  its.drawImage(picture, x, y, w, h)
  return new Promise<Blob>((has) => {
    canvas.toBlob((blob) => has(blob!), 'image/jpeg')
  })
}
/** As a camera would have taken it. */
const photo = (of: string) => {
  const { wide, high } = A_PHOTO
  return drawnAs(of, A_PHOTO, [wide * 0.28, high * 0.06, wide * 0.44, wide * 0.57])
}
const INSIDE: Record<string, () => Promise<Blob>> = {
  1: () => fetch(rent).then((its) => its.blob()),
  4: () => photo(flowers),
  5: () => photo(cake),
}
const idOf = (part: string) => `00000000-0000-4000-8000-00000000f00${part}`,
  asFile = ({ part, name, kind, size }: Paper, asked: string): MadeFile => ({
    id: idOf(part),
    n: 1,
    name,
    kind,
    size,
    asked,
    open: [],
    job: idOf(part),
    step: `attached rent ${part}`,
    outOf: 'Gmail',
    until: '2026-12-31T17:48:00.000Z',
    madeAt: ago(0),
  })

/** `short`: what it says, made short. */
export const attached = (
  answer: () => Omit<Papers, 'at'> | null | Fault,
  short: unknown = { words: 'It’s 40 dollars more from March. Change your standing order before the first of March.' },
  more: Partial<Facts> = {},
): Partial<Facts> => {
  const files = [RENT, LETTER, SHEET, FLOWERS, CAKE].map((one) => asFile(one, 'What did Tola attach?'))
  return {
    apps: [GMAIL],
    files,
    ...more,
    server: {
      'POST /api/apps/inbox': async (asked: { do: string; part: string }) => {
        await new Promise((next) => {
          setTimeout(next, asked.do === 'papers' ? LOOKS_MS : LOOKS_MS / 3)
        })
        if (asked.do === 'paper') return { person: 'you', files: files.filter(({ id }) => id === idOf(asked.part)) }
        const papers = answer()
        return papers && 'code' in papers ? papers : { papers }
      },
      'POST /api/signing/short': () => short,
      ...Object.fromEntries(
        files.flatMap(({ id }, i) => [
          [`GET /api/files/${id}`, () => INSIDE[[1, 2, 3, 4, 5][i]!]?.() ?? new Blob(['nothing'])],
          [`PUT /api/files/${id}`, () => ({ person: 'you', files: [] })],
        ]),
      ),
      ...more.server,
    },
  }
}
