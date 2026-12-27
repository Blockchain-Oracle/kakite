import type { Watched } from '../watching'

export const en = {
  offer: 'Captions for this?',
  offerBody: 'What’s said is written here, and any part of it can be signed to you.',
  yes: 'Show captions',
  signPart: 'Sign this part',
  /** Beside the key, until they've done one of the two. */
  orPress: 'Or press a line.',
  /** The same, where the key is further away. */
  anyLine: 'Press any line to have it signed.',
  stopHer: 'Stop',
  keep: 'Keep the words',
  isKept: 'Kept',
  open: 'Open',
  off: 'Captions off',
  sum: 'Sum it up',
}

/** What a call says otherwise. */
export const watched: Watched = {
  title: 'Captions',
  first: 'What’s said comes here.',
  onTop: 'Keep over the video',
  goes: 'OpenAI only gets them if you ask for notes. They can keep them for 30 days.',
  asking: { share: 'Choose the video’s tab, and turn on its sound' },
  check: { share: 'Is it playing? If it is, end this and choose its tab again with its sound on.', mac: 'Is it playing on this Mac?' },
  fix: 'Choose the tab again, and switch on its sound in the same window.',
  notes: { writing: 'Summing it up', failed: 'That didn’t work. Every word is below.', ended: 'What you watched', another: 'Another video', sign: 'Sign the summary to me', fileName: 'Captions', notKept: 'These words aren’t kept unless you want them.' },
}
