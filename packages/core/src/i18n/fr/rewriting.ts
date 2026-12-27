import type { RewritingWords } from '../rewriting'

export const fr: RewritingWords = {
  open: 'Réécrire',
  title: 'Rendre le texte',
  ways: { shorter: 'Court', simpler: 'Simple', friendlier: 'Amical', formal: 'Formel' },
  sign: 'Signer le changement',
  hint: 'Signez ce qui doit changer. Par exemple : « Mets vendredi, pas jeudi. »',
  working: 'Réécriture',
  signed: 'Vous avez signé',
  now: 'Maintenant',
  before: 'Avant',
  same: 'Rien n’a changé. Essayez autrement.',
  lost: (facts) => `Le texte ne dit plus ${facts}.`,
  added: (facts) => `Le texte dit maintenant ${facts}. Avant, non.`,
  use: 'Prendre celui-ci',
  back: 'Annuler',
  leave: 'Laisser comme avant',
  did: 'Réécrit.',
  trouble: {
    failed: 'Ça n’est pas passé. Votre texte est tel que vous le voyez. Réessayez.',
    offline: 'Vous êtes hors ligne. Votre texte est tel que vous le voyez. Réessayez une fois en ligne.',
    tooLong: 'C’est trop long pour une fois. Choisissez une partie.',
    used: 'C’est tout pour l’écriture d’aujourd’hui. Votre texte est tel que vous le voyez.',
  },
}
