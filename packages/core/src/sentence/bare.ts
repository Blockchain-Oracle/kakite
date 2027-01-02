// An order without what people put around it: a greeting, a "please", "can you". Nothing is imported here, so whatever reads a sentence can use it.
const CALLED = /^(?:(?:hey|ok|okay) )?kakite,? /,
  POLITE = /^(?:(?:please|ok|okay|hey|so|now|just),? )+|,? (?:please|(?:right )?now|for me|thanks|thank you)$/g,
  ASKED = /^(?:can|could|will|would) you (?:please )?|^i (?:want|need|would like) you to /
/** Without what people say to be friendly. */
export function bareOrder(said: string) {
  let one = said
    .toLowerCase()
    .replaceAll(/[’'"“”]/g, '')
    .replaceAll(/\s+/g, ' ')
    .replace(/[.!?\s]+$/, '')
    .trim()
  one = one.replace(CALLED, '')
  for (let was = ''; was !== one;) {
    was = one
    one = one.replaceAll(POLITE, '').trim()
  }
  return one.replace(ASKED, '').trim()
}
