/** The Mac app people can download now. Written by scripts/ship-mac.sh once Apple has approved it and it's on our server. */
export type MacRelease = { version: string; on: string; megabytes: number }
export const MAC_RELEASE = undefined as MacRelease | undefined
