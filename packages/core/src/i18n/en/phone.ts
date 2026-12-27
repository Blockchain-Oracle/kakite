/** The words for having it on a phone: putting it there, and when there's no connection. */
export const en = {
  /** What it is, in the phone's own question. */
  about: 'Sign it, and it’s written. Have English signed to you. Put the words under a video you’ve signed.',
  /** Beside the languages, for anyone who looks for it. */
  menu: 'Put it on your phone',
  title: 'Keep it on your phone',
  body: 'It opens like an app, ready for you to sign.',
  /** An iPhone gives each app on the home screen its own storage, and nothing comes along (tried on iOS 26.5). */
  fresh: 'It opens like an app. What you kept stays in this browser.',
  /** Android only. An iPhone can't. */
  share: 'It opens like an app, and you can share videos and messages to it.',
  add: 'Add it',
  later: 'Not now',
  close: 'Got it',
  /** What these buttons are called on the phone itself. */
  presses: { dots: 'The three dots', share: 'Share', more: 'View More', plus: 'Add to Home Screen', add: 'Add', install: 'Add app to Home screen' },
  how: 'Press these, one after the other',
  /** Inside another app, where nothing can be added. */
  elsewhere: (browser: string) => `This page is open inside another app. Open it in ${browser} to add it.`,
}
