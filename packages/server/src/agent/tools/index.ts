// Kakite's own tools. This is the only place that knows one by its name.
import type { OwnTool } from '../tool.ts'
import { answerWithAFew } from './answer-with-a-few.ts'
import { askThePerson } from './ask-the-person.ts'
import { carryOnAfterYes } from './carry-on-after-yes.ts'
import { comeBackLater } from './come-back-later.ts'
import { connectApp } from './connect-app.ts'
import { due } from './due.ts'
import { findAnApp } from './find-an-app.ts'
import { forget } from './forget.ts'
import { forTheOtherOne, goOnIn } from './go-on-in.ts'
import { howKakiteWorks } from './how-kakite-works.ts'
import { howTheyWrite } from './how-they-write.ts'
import { itGivesOrders } from './it-gives-orders.ts'
import { keepTheirFiles } from './keep-files.ts'
import { keepNote } from './keep-note.ts'
import { lookOnTheWeb } from './look-on-the-web.ts'
import { makeFile } from './make-file.ts'
import { neverBringUp } from './never-bring-up.ts'
import { pickFile } from './pick-file.ts'
import { readAFile } from './read-a-file.ts'
import { remember } from './remember.ts'
import { rememberHow } from './remember-how.ts'
import { rememberWhich } from './remember-which.ts'
import { tellWhenTheyWrite } from './tell-when-they-write.ts'
import { theirNotes } from './their-notes.ts'
import { whereItsFrom } from './where-from.ts'

/** Those it has in every job. The brain reads them in this order, and another one would be paid for as if it were all new. */
export const ALWAYS: OwnTool[] = [
  askThePerson,
  carryOnAfterYes,
  findAnApp,
  connectApp,
  rememberWhich,
  due,
  theirNotes,
  howTheyWrite,
  makeFile,
  pickFile,
  keepTheirFiles,
  comeBackLater,
  keepNote,
  rememberHow,
  answerWithAFew,
  whereItsFrom,
  howKakiteWorks,
  goOnIn,
  remember,
  forget,
  neverBringUp,
  itGivesOrders,
  tellWhenTheyWrite,
]
/** `prompt.ts` says when it has the other three. */
const ALL = [...ALWAYS, forTheOtherOne, lookOnTheWeb, readAFile]
export const ownTool = (name: string) => ALL.find((one) => one.name === name)
