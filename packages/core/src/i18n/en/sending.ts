/** A signed video on its way to somebody. */
export const en = {
  /** Under a sentence they signed. */
  send: 'Send the video',
  title: 'Your video',
  /** What the file is called when it arrives. */
  file: 'Signed message',
  words: 'Words under it',
  /** Beside the switch. */
  without: 'Turn it off for someone who signs.',
  line: 'These words stand under it',
  making: (part: number) => `Making it, ${Math.round(part * 100)}%`,
  size: (mb: string, fitsEmail: boolean) => (fitsEmail ? `${mb} MB, small enough for email.` : `${mb} MB, too big for most email.`),
  drag: 'You can also drag the picture where you want it.',
  sendIt: 'Send it',
  share: 'Share',
  save: 'Save it',
  saved: 'Saved',
  copy: 'Copy the video',
  back: 'Back to the words',
  filmAgain: 'Film it again',
  failed: 'We couldn’t make the video.',
  again: 'Try again',
  or: 'Or:',
  /** A longer one is read while it's already on the screen. */
  reading: 'Reading what you signed',
  nothing: 'We didn’t see any signing, so there are no words under it.',
  used: 'Today’s reading is used up, so some of it has no words.',
  unread: 'We couldn’t read all of it. You can still send it.',
  there: (app: string) => `Video in ${app}`,
  copied: 'Video copied',
}
