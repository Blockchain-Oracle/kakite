// Which of the people in front of the camera is you. You're in the middle of the picture, and everybody else is painted over before anything is sent.
import { frameFor, hideFor, sameAs, type Cut, type Face, type Frame, type Size } from './cut.ts'
import { LEFT_MS, TOO_CLOSE, TWO_PEOPLE_FOR_MS } from './numbers.ts'
import type { Side } from './watching.ts'

type Options = {
  /** How big the camera's picture is, and how big the one that's sent. */
  picture: { camera: Size; size: Size; cut: (to: Cut) => void }
  /** Something is being signed, or could be. */
  isBusy: () => boolean
  /** Two people are there, and nobody has said yet which one is you. */
  isAsked: () => boolean
  asks: (pick: (side: Side) => void) => void
  /** It's clear who signs. `picked`: because they said so. */
  decided: (picked: boolean) => void
}
export function whoSigns({ picture, isBusy, isAsked, asks, decided }: Options) {
  /** `sure` once you were there alone, or said which one is you. `them` is everybody else, painted over until they've really left. */
  let you: Face | undefined,
    youSeenAt = 0,
    aloneSince = 0,
    sure = false,
    them: { face: Face; at: number }[] = [],
    twoSeenAt = -Infinity,
    /** Two people are there and it isn't clear yet who signs. */ twoSince: number | undefined
  let frame: Frame = frameFor(picture.camera, picture.size)

  const isYou = (face: Face, at: number) => {
    you = face
    youSeenAt = at
  }
  const show = () => {
    // The frame never moves while they sign: that would change how the signs look. Painting somebody over can't wait.
    if (!isBusy()) frame = frameFor(picture.camera, picture.size, you)
    const others = them.map(({ face }) => face)
    picture.cut({ ...frame, hide: you ? hideFor(picture.camera, frame, you, others) : [] })
  }
  const isClear = (picked: boolean) => {
    twoSince = undefined
    show()
    decided(picked)
  }
  const askWhich = (people: Face[]) => {
    // Until they say, nobody is sent or filmed.
    picture.cut({ ...frame, hide: [{ x: 0, width: frame.width }] })
    asks((side) => {
      // Shown as a mirror: your left is the camera's right.
      const chosen = side === 'left' ? people.at(-1)! : people[0]!,
        at = performance.now()
      isYou(chosen, at)
      sure = true
      them = people.filter((one) => one !== chosen).map((face) => ({ face, at }))
      isClear(true)
    })
  }

  return {
    /** Your face in the picture that's looked at, in heights of it. `shape`: how wide that picture is for its height. */
    inFrame({ width, height }: Size) {
      if (!you) return undefined
      return {
        x: (you.x * width - frame.x) / frame.height,
        y: (you.y * height - frame.y) / frame.height,
        width: (you.width * width) / frame.height,
        shape: frame.width / frame.height,
      }
    },
    /** When your face was last there. Nothing before the first time. */
    get seenAt() {
      return youSeenAt
    },
    /** So near that your hands don't fit in the picture. */
    get isClose() {
      return Boolean(you && you.width > TOO_CLOSE)
    },
    /** You're known, and somebody else is there too. */
    get withOthers() {
      return Boolean(you && them.length)
    },
    get unclearSince() {
      return twoSince
    },
    /** You were the only one there when it began. Whoever comes now isn't you. */
    began() {
      if (you) sure = true
    },
    /** One person, or you among them. */
    isThere: (people: Face[]) => people.length === 1 || (sure && Boolean(you && sameAs(you, people))),
    /** `seen` is every face, and `people` the ones that could be you. */
    look(seen: Face[], people: Face[], at: number) {
      if (people.length > 1) twoSeenAt = at
      if (!sure && at - twoSeenAt < (isAsked() ? LEFT_MS : TWO_PEOPLE_FOR_MS)) {
        if (people.length < 2 || isBusy()) return
        twoSince ??= at
        if (at - twoSince >= TWO_PEOPLE_FOR_MS) askWhich(people)
        return
      }
      if (you) {
        const me = sameAs(you, seen)
        // While your own face is missed, a new one could be you. Only the ones that were there already are somebody else.
        const others = people.filter((one) => (me ? one !== me : them.some(({ face }) => sameAs(face, [one]))))
        if (me) isYou(me, at)
        else if (at - youSeenAt > LEFT_MS && !isBusy()) {
          you = undefined
          sure = false
          them = []
        }
        if (you)
          them = [
            ...others.map((face) => ({ face, at })),
            ...them.filter((one) => at - one.at < LEFT_MS && !sameAs(one.face, others)),
          ]
        if (at - aloneSince > TWO_PEOPLE_FOR_MS) sure = Boolean(you)
      } else if (people[0]) {
        isYou(people[0], at)
        aloneSince = at
      }
      if (twoSince === undefined) show()
      else isClear(false)
    },
  }
}
