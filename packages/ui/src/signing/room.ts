const LAPTOP = 'lg:aspect-4/3 lg:h-auto'

/** How tall the picture is. On a phone it takes less of the screen while nobody signs, so there's more of the words. */
export const ROOM = {
  signing: `${LAPTOP} h-[34svh] max-lg:[@media(height<44rem)]:h-[28svh]`,
  still: `${LAPTOP} h-[25svh] max-lg:[@media(height<44rem)]:h-[21svh]`,
  /** Only the switch is left of it. */
  none: LAPTOP,
}
