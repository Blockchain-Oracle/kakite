// "Open my CV.": a file by its name (rule 13), and what only sounds like one.
import { ai, box, deed, web, type Line } from './sentences.ts'

const each = (all: string, is: Line[1], here: Line[2] = {}) => all.split('|').map((says): Line => [says, is, here])
const cv = { name: 'CV', kind: 'any', newest: false, isSure: false },
  contract = { name: 'contract', newest: false, isSure: true }

export const FINDS_FILES: Record<string, Line[]> = {
  'a file by its name': [
    ...each('Open my CV.|Can you open my CV, please?|Pull up my CV', deed('file', { ...cv, wants: 'open' })),
    ...each('Where’s my CV?|Where did I save my CV?', deed('file', { ...cv, wants: 'where' })),
    ['Open Mom’s card.', deed('file', { name: 'Mom’s card', wants: 'open', isSure: false })],
    ['Open budget.xlsx', deed('file', { name: 'budget.xlsx', wants: 'open' })],
    ['Open the contract PDF', deed('file', { ...contract, kind: 'pdf', wants: 'open', isSure: false })],
    ['Open the file called contract', deed('file', { ...contract, kind: 'any', wants: 'open' })],
    ['Find the contract on my Mac', deed('file', { ...contract, kind: 'any', wants: 'where' })],
    ['Open the contract in my downloads', deed('file', { ...contract, in: 'downloads', wants: 'open' })],
    ['Show me my latest screenshot', deed('file', { kind: 'screenshot', newest: true, wants: 'open', isSure: true })],
    ...each(
      'Open my latest download|Open the last thing I downloaded|Open what I just downloaded',
      deed('file', { in: 'downloads', newest: true, wants: 'open', isSure: true }),
    ),
    // What Kakite made lies in Library, so it's looked for on a page in a browser too.
    ['Open Mom’s card.', deed('file', { name: 'Mom’s card' }), web],
  ],
  'not a file': [
    // An app, a page or a letter of that name comes first.
    ['Open Notes', deed('open', { what: 'Notes' })],
    ['Open my calendar', deed('open')],
    ['Open my library', deed('go', { page: 'library' })],
    ...each(
      'Open it|Open that one|Open the link|Open the letter|Open the next one|Open a file|Find a dentist|Find the nearest pharmacy|Where’s my phone?|Find out what he wants|Show me how to open it|Show me what Maya wrote|Open the file and send it to Dad|Open the file from Tola|Show me my friends|Find my flight|Where is Maya?|Open my CV and put it beside Gmail|Show me flights to Lagos|Find my flight to Lagos and tell me when it lands',
      ai,
    ),
    // In a text box it may be for somebody.
    ...each('Open my CV.|Where’s the contract?|Find my keys', ai, box),
    // And this can be for nobody.
    ['Find the contract on my Mac', deed('file'), box],
  ],
}
