// Whether you're muted in another app, by what its own button is called. A button says what it does next: "Unmute" means you're muted now.
// No list of apps. Where none of these words is found, nobody knows, and then it isn't said either.

/** A button, or a line in the app's menu, as the Mac reads it. `isPressed`: it's one that stays down. */
export type MuteButton = { name: string; isPressed?: boolean | undefined }

const MIC = '(?:mic|microphone|audio)',
  MY = '(?:my |your )?',
  /** "Unmute (⌘D)", "Mute mic, button", and nothing longer: "Mute notifications" is something else. */ END = String.raw`(?:\s*(?:[(,;:⌘⌃⌥⇧].*)?)$`

/** Written so that the Mac finds them with the very same rules. Capital letters don't count. */
export const SAYS_MUTED = [
    `^unmute(?: ${MY}${MIC}| (?:myself|me))?${END}`,
    `^turn on ${MY}${MIC}${END}`,
    `^turn ${MY}${MIC} on${END}`,
  ],
  SAYS_OPEN = [
    `^mute(?: ${MY}${MIC}| (?:myself|me))?${END}`,
    `^turn off ${MY}${MIC}${END}`,
    `^turn ${MY}${MIC} off${END}`,
  ]

const any = (all: readonly string[]) => {
    const its = all.map((one) => new RegExp(one, 'iu'))
    return (name: string) => its.some((one) => one.test(name.trim()))
  },
  saysMuted = any(SAYS_MUTED),
  saysOpen = any(SAYS_OPEN)

/** `undefined`: it can't be told. A button that's called "Mute" and is down means muted. */
export function isMutedBy({ name, isPressed }: MuteButton): boolean | undefined {
  if (saysMuted(name)) return true
  if (saysOpen(name)) return Boolean(isPressed)
  return undefined
}
