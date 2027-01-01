// The phone buzzes, so it's noticed face down too. Never a sound.
/** Twice. */
const BUZZ = [220, 120, 220]
/** An iPhone's browser can't. There it comes with the app. */
export const buzz = (how: readonly number[] = BUZZ) => {
  try {
    navigator.vibrate?.([...how])
  } catch {
    /* a browser that was told not to */
  }
}
/** Again and again, until it's stopped. */
export function keepsBuzzing(everyMs: number, how?: readonly number[]) {
  buzz(how)
  const again = setInterval(() => buzz(how), everyMs)
  return () => {
    clearInterval(again)
    buzz([0])
  }
}
