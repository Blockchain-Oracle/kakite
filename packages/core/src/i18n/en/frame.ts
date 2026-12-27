import type { Job, Place } from '../../constants/jobs'

/** The words around every job: getting between them, and what was kept. */
export const en = {
  jobs: { sign: 'Sign', read: 'Read to me', videos: 'Videos', calls: 'Calls' } satisfies Record<Job, string>,
  /** Under an icon on a phone, where there's no room for more. */
  short: { sign: 'Sign', read: 'Read', videos: 'Videos', calls: 'Calls' } satisfies Record<Job, string>,
  /** The name in the tab. */
  titles: { sign: 'Sign, and it’s written', read: 'English, signed to you', videos: 'Captions for a video you’ve signed', calls: 'Sign a reply on a call', kept: 'What you signed', apps: 'My apps', mine: 'My words', status: 'Is it working?' } satisfies Record<Place, string>,
  /** Under the name when someone finds the page in a search, or sends its link. */
  about: {
    sign: 'Sign to your camera. A few seconds later it’s in good English, ready to send. Or it’s done: a reminder, an answer, a message.',
    read: 'Paste an email, or take a photo of a letter. It’s signed to you in ASL, one sentence at a time.',
    videos: 'Choose a video of you signing. It gets English under it, ready to check, change and save.',
    calls: 'Captions for a call in your browser, or for the person in front of you. Sign your answer, and it’s written or said aloud.',
    status: 'What works right now, and what you can still do when something doesn’t.',
  } satisfies Partial<Record<Place, string>>,
  places: 'What it does',
  language: 'Language',
  kept: {
    title: 'What you signed',
    find: 'Find something you signed',
    none: 'Nothing here yet.',
    noneBody: 'What you sign is kept here, on this device only.',
    notFound: 'Nothing with those words.',
    today: 'Today',
    yesterday: 'Yesterday',
    needsYou: 'Needs you',
    into: (app: string) => `In ${app}`,
    pick: 'The two readings didn’t match. Which one is right?',
    first: 'First reading',
    second: 'Second reading',
    clip: 'You, signing this',
    sign: 'Sign something',
    copy: 'Copy',
    copied: 'Copied',
    email: 'Open in email',
    remove: 'Delete',
    removed: 'Deleted.',
    undo: 'Undo',
    where: 'Only on this device.',
    /** What they signed in the last seven days. */
    week: (sentences: number, words: number) => `${sentences} sentences this week, ${words} words you didn’t have to type.`,
    save: 'Save it all as a file',
    saving: 'Making your file',
    notSaved: 'That didn’t save. Try again',
    /** On the page inside that file. */
    everything: 'Everything you kept',
    savedOn: (day: string) => `Saved on ${day}. The films are in the folder beside this page.`,
    films: 'films',
    removeAll: 'Delete everything',
    removeAllAsk: 'Delete everything you signed, your videos, your calls and your own words? It can’t be brought back.',
    yes: 'Yes, delete it',
    no: 'Keep it',
    keep: 'Keep what I sign',
    fileName: 'Everything you kept',
  },
}
