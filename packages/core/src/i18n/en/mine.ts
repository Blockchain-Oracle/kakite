/** Their own words, short cuts and ways to write: where they're kept, and where they're offered. */
export const en = {
  title: 'My words',
  where: 'Kept on this device. When you sign, your names are sent to Sign-Speak and OpenAI too, and your ways to write to OpenAI, so it’s written right.',
  notKept: 'This browser doesn’t keep anything, so these are gone when you close the page.',
  undo: 'Undo',
  remove: 'Delete',
  done: 'Done',
  save: 'Save',
  cancel: 'Cancel',
  removed: (what: string) => `Deleted “${what}”.`,

  names: {
    group: 'Names and words',
    body: 'Spelled your way, every time.',
    add: 'Add a name',
    empty: 'Type a name',
    change: (name: string) => `Change ${name}`,
    label: 'How it’s spelled',
    misread: 'It used to be read as',
    forget: (wrong: string) => `Stop changing ${wrong}`,
    known: 'That one’s already here.',
    full: 'That’s as many as it can hold. Delete one to add another.',
    all: (count: number) => `See all ${count}`,
  },

  shortcuts: {
    group: 'Short cuts',
    body: 'Sign a few words, and it writes the whole thing.',
    add: 'Add a short cut',
    sign: 'When I sign',
    signEmpty: 'my address',
    writes: 'it writes',
    writesEmpty: 'The whole address, or anything you write often',
    change: (sign: string) => `Change ${sign}`,
    taken: 'You already have one with that name.',
    often: 'People sign this all day. It would open when you don’t mean it.',
    /** Under a sentence. */
    opened: (sign: string) => `Short cut: ${sign}.`,
    back: 'Write what I signed',
    offer: (sign: string) => `Write out “${sign}”`,
  },

  ways: {
    group: 'Ways to write',
    body: 'Tell it once how something should sound.',
    add: 'Add a way to write',
    name: 'Name',
    nameEmpty: 'Email to my boss',
    how: 'How should it sound?',
    howEmpty: 'Start with Hi Dana. Short and polite. End with Thanks.',
    test: 'Try it',
    trying: 'Writing it your way',
    before: 'You signed',
    after: 'It writes',
    failed: 'Couldn’t try it just now. You can still save it.',
    change: (name: string) => `Change ${name}`,
    taken: 'You already have one with that name.',
    /** Used to try it on until they've signed something. */
    example: 'I can’t come tomorrow at 3:30. Can we meet on Friday?',
    /** On a Mac. */
    key: (name: string) => `The key for ${name}`,
    addKey: 'Give it a key',
    removeKey: (name: string) => `Take the key away from ${name}`,
  },

  /** Under a sentence that was changed by hand. */
  teach: {
    ask: (now: string, was: string) => `Always write “${now}”, not “${was}”?`,
    yes: 'Always',
    no: 'Just this once',
    done: (now: string) => `From now on it’s “${now}”.`,
  },

  writeIn: {
    label: 'Write it in',
    waiting: (language: string) => `Writing it in ${language}`,
    failed: (language: string) => `Couldn’t write it in ${language}. This is the English.`,
    again: 'Try again',
    lost: (facts: string) => `Check this. I can’t find ${facts} in it.`,
    names: { en: 'English', es: 'Spanish', fr: 'French', pt: 'Portuguese', de: 'German', it: 'Italian', ar: 'Arabic', zh: 'Chinese', ja: 'Japanese', ko: 'Korean', vi: 'Vietnamese', ru: 'Russian' },
  },

  wrong: {
    open: 'This was read wrong',
    title: 'What did you really sign?',
    body: 'Sign-Speak makes the AI that read this. They get these words and the ones you type, so it can get better. Your video isn’t sent again.',
    read: 'It read',
    meant: 'You signed',
    send: 'Send to Sign-Speak',
    sending: 'Sending',
    sent: 'Sent. Thank you.',
    failed: 'It didn’t go through. Nothing is lost, try again.',
  },

  /** What it did, after a sign that changes the text instead of adding to it. */
  did: {
    delete: 'Deleted the last sentence.',
    'new-line': 'Started a new line.',
    undo: 'Undone.',
    send: 'It isn’t sent from here. Copy it or email it.',
    write: (text: string) => `Write “${text}” instead`,
  },

  fix: {
    group: 'Fix it by signing',
    body: 'Sign one of these and nothing else.',
    does: { delete: 'The last sentence is gone.', 'new-line': 'The next words start below.', undo: 'Back to how it was.', send: 'It asks you first, then sends.' },
  },

  move: {
    group: 'Take it with you',
    body: 'One file with everything on this page, for another computer.',
    save: 'Save to a file',
    open: 'Open a file',
    fileName: 'my-words',
    added: (parts: string[]) => `Added ${parts.join(', ')}.`,
    words: (n: number) => (n === 1 ? '1 name' : `${n} names`),
    shortcuts: (n: number) => (n === 1 ? '1 short cut' : `${n} short cuts`),
    ways: (n: number) => (n === 1 ? '1 way to write' : `${n} ways to write`),
    nothingNew: 'Everything in it was already here.',
    broken: 'That isn’t a file from here. Nothing was changed.',
  },
}
