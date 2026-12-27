import type { MacWordsForCalls } from '../mac-calls'

export const fr: MacWordsForCalls = {
  refused: { what: 'Votre Mac ne laisse pas Kakite écouter.', fix: 'Activez Kakite dans les réglages de votre Mac, puis réessayez.' },
  watch: { name: 'Une vidéo sur ce Mac', body: 'En mots, et n’importe quel passage en signes.' },
  panel: {
    offer: 'Suivre cet appel ?',
    offerBody: 'Ce qu’ils disent s’écrit ici, sous votre caméra.',
    yes: 'Le suivre',
    no: 'Pas maintenant',
    never: 'Ne plus demander',
    notes: 'Notes',
    answer: (keys) => `Appuyez sur ${keys} pour répondre.`,
    openSettings: 'Ouvrir Réglages',
    again: 'Réessayer',
  },
}
