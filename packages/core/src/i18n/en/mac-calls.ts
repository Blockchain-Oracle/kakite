/** Around a call on a Mac: what the panel says, and where a Mac says something else than a browser. */
export const en = {
  refused: { what: 'Your Mac won’t let Kakite listen.', fix: 'Turn on Kakite in your Mac’s settings, then try again.' },
  watch: { name: 'A video on this Mac', body: 'In words, and any part of it signed to you.' },
  panel: {
    offer: 'Follow this call?',
    offerBody: 'What they say is written here, under your camera.',
    yes: 'Follow it',
    no: 'Not now',
    never: 'Don’t ask again',
    notes: 'Notes',
    answer: (keys: string) => `Press ${keys} to answer.`,
    openSettings: 'Open Settings',
    again: 'Try again',
  },
}
