// "Fill this in for me.": an order also while their cursor stands in one of the boxes, and what only sounds like one.
import { ai, box, deed, web, type Line } from './sentences.ts'

const each = (all: string, is: Line[1], here: Line[2] = {}) => all.split('|').map((says): Line => [says, is, here])
const FORM =
  'Fill this in for me.|Fill in the form|Fill out this form|Fill the form in|Can you fill it out?|Please fill it in|Fill in what you know|Fill in everything|Complete the form|Fill in the empty boxes|Fill in my details|Put my details in|Enter my information here'

export const FILLS_IN: Record<string, Line[]> = {
  'a form': [
    ...each(FORM, deed('fill_in')),
    ...each(FORM, deed('fill_in'), box),
    ['Fill this in for me.', ['not-here', { onTheMac: true }], web],
    // Whose boxes, or with what: somebody has to think about it.
    ...each(
      'Fill in Maya’s details|Fill it in with my work address|Fill in the form and send it|Help me fill in the form|What do I still have to fill in?|Fill my glass',
      ai,
    ),
  ],
}
