import type { Part } from '../running'

/** Whether it's all running: one line in the header while something isn't, and the page behind it. */
export const en = {
  /** One line on a phone, so short. */
  line: {
    offline: 'No connection. What you kept is here.',
    server: 'Our server is down. What you kept is here.',
    signing: 'Reading signs is down. It isn’t you.',
    used: 'Today’s signing is used up. You can type.',
    writing: 'Tidying is down. You get the words as read.',
  },
  title: 'Is it working?',
  looking: 'Looking…',
  all: 'Everything is working.',
  some: 'Not all of it. Here’s what you can do.',
  unsure: 'Nothing we know of is down. Some parts haven’t been checked yet.',
  works: 'Working',
  isDown: 'Down',
  part: 'Partly',
  used: 'Used up today',
  unknown: 'Not checked yet',
  help: 'Guides and fixes',
  tell: 'Tell us what happened',
  makers: 'Signs are read, and signed to you, by Sign-Speak. Words are tidied by OpenAI. We know this from our last requests to them.',
  /** What still works, thing by thing. Unset where nothing changes. */
  parts: {
    sign: { noServer: 'You can type and copy. Nothing you kept is lost.', noSigning: 'Type instead. It’s still tidied, and things still get done.', noWriting: 'Your words come out the way they were read. Things to do and answers wait.' },
    read: { noServer: 'The English you pasted stays here.', noSigning: 'You can still read the English, and press a word for its meaning.', noWriting: 'Letters in English are still signed to you. Photos and questions wait.' },
    videos: { noServer: 'The videos you kept still open.', noSigning: 'The ones that are done still open. New ones wait.', noWriting: undefined },
    calls: { noServer: 'The calls you kept are still here.', noSigning: 'The calls you kept are still here.', noWriting: 'People are still written down. The short notes wait.' },
    kept: { noServer: undefined, noSigning: undefined, noWriting: undefined },
  } as Record<Part, Record<'noServer' | 'noSigning' | 'noWriting', string | undefined>>,
}
