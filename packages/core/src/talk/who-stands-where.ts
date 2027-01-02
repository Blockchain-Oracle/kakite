// A talk is drawn in one place, in three sizes: on its page, small over your other apps, and as one line. Here stands who is where in it, and how large. Nothing is drawn here.

export type Size = 'page' | 'small' | 'line'
/** Beside the window of another app: so wide is the strip at the right edge of the screen. */
export const SIGNER_LANE = 364
export type Space = {
  /** What it may take. */ width: number
  height: number
  /** So much of the top belongs to the camera. */ housing: number
}
export type Who = {
  /** Somebody signs to you, or has in this talk. They stay there between two sentences. */ hasSigner: boolean
  /** You can be seen. */ camera: boolean
  /** Your hands are up, you say something, or it's your turn. */ isYours: boolean
  /** Over other apps, with one button more. */ hasAnswer?: boolean
}
export type Stands = {
  width: number
  height: number
  /** The large picture. Nobody stands there when nobody signs and your camera is off. */ picture?:
    | { who: 'signer' | 'you'; width: number; height: number }
    | undefined
  /** In the corner of that picture, a little larger while it's your turn. Out of its width. */ you?: number | undefined
  /** On a phone the words stand under the picture, and not beside it. */ isTall: boolean
  /** Where the words begin, from the left, and how far from the right they end. */ words: { from: number; to: number }
}

const EDGE = 16,
  PICTURE = { most: 0.47, wide: 1.255, /** Of the height, when the words stand under it. */ tall: 0.47 },
  YOU = { usual: 0.36, yours: 0.43 },
  WORDS = { behindPicture: 46, alone: 46, right: 26 },
  MOST = { page: 940, small: 780 },
  /** With the words alone it needs less, and with one button more a little more of it. */ WORDS_ONLY = 560,
  WITH_ANSWER = 680,
  /** On a phone the words stand under the picture, and the buttons under them. */ SMALL_HEIGHT = {
    wide: 220,
    tall: 340,
  },
  /** Narrower than this, and no sentence fits beside a picture. */ TALL_UNDER = 600,
  LINE = { width: 292, height: 34 }

export function whoStandsWhere(size: Size, space: Space, who: Who): Stands {
  if (size === 'line')
    return {
      width: Math.min(LINE.width, space.width),
      height: Math.max(LINE.height, space.housing),
      isTall: false,
      words: { from: EDGE, to: EDGE },
    }
  const isSmall = size === 'small',
    hasPicture = who.hasSigner || who.camera,
    alone = who.hasAnswer ? WITH_ANSWER : WORDS_ONLY,
    width = Math.min(isSmall ? (hasPicture ? MOST.small : alone) : MOST.page, space.width),
    height = isSmall ? space.housing + SMALL_HEIGHT[width < TALL_UNDER ? 'tall' : 'wide'] : space.height
  if (!hasPicture)
    return {
      width,
      height,
      isTall: width < TALL_UNDER,
      words: { from: width < TALL_UNDER ? WORDS.right : WORDS.alone, to: WORDS.right },
    }
  // Whoever signs to you stays large, also while you answer (rule 42). You're the one in the corner.
  const is = who.hasSigner ? 'signer' : 'you',
    you = who.hasSigner && who.camera && { you: who.isYours ? YOU.yours : YOU.usual }
  if (width < TALL_UNDER)
    return {
      width,
      height,
      picture: { who: is, width: width - 2 * EDGE, height: Math.round((height - space.housing) * PICTURE.tall) },
      ...you,
      isTall: true,
      words: { from: WORDS.right, to: WORDS.right },
    }
  const tall = height - space.housing - 2 * EDGE,
    wide = Math.round(Math.min(width * PICTURE.most, tall * PICTURE.wide))
  return {
    width,
    height,
    picture: { who: is, width: wide, height: tall },
    ...you,
    isTall: false,
    words: { from: wide + WORDS.behindPicture, to: WORDS.right },
  }
}

/** Where the free part of the page is: on the Mac's screen, or in the browser's window. */
export type Page = { left: number; right: number; top: number; height: number }
const OF_THE_PAGE = { most: 384, share: 0.49 },
  /** A phone is held upright, and there the page has its buttons and little else. */ OF_A_PHONE = {
    most: 420,
    share: 0.53,
  },
  BESIDE = 14,
  BESIDE_ON_PHONE = 6
/** The black hangs from `middle`. So wide that it ends before the page does on both sides, and so low that the page keeps its lower half. */
export function spaceOnPage(page: Page, middle: number, hasSeats: boolean): Omit<Space, 'housing'> {
  const isPhone = page.right - page.left < TALL_UNDER,
    { most, share } = isPhone ? OF_A_PHONE : OF_THE_PAGE,
    beside = isPhone ? BESIDE_ON_PHONE : BESIDE,
    under = hasSeats ? 54 : BESIDE
  return {
    width: Math.round(2 * Math.min(middle - page.left - beside, page.right - beside - middle)),
    height: Math.round(page.top + Math.min(page.height * share, most) - under),
  }
}
