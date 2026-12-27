import type { Watched, WatchingWords } from '../watching'

export const fr: WatchingWords = {
  offer: 'Des sous-titres pour ceci ?',
  offerBody: 'Ce qui se dit s’écrit ici, et n’importe quel passage peut vous être signé.',
  yes: 'Voir les sous-titres',
  signPart: 'Signer ce passage',
  orPress: 'Ou appuyez sur une ligne.',
  anyLine: 'Appuyez sur une ligne pour la voir en signes.',
  stopHer: 'Arrêter',
  keep: 'Garder les mots',
  isKept: 'Gardé',
  open: 'Ouvrir',
  off: 'Fin des sous-titres',
  sum: 'Résumer',
}

/** What a call says otherwise. */
export const watched: Watched = {
  title: 'Sous-titres',
  first: 'Ce qui se dit arrive ici.',
  onTop: 'Garder sur la vidéo',
  goes: 'OpenAI ne les reçoit que si vous demandez des notes. OpenAI peut les garder 30 jours.',
  asking: { share: 'Choisissez l’onglet de la vidéo et activez son audio' },
  check: { share: 'La vidéo est-elle en cours ? Si oui, terminez et choisissez son onglet de nouveau avec le son.', mac: 'La vidéo est-elle en cours sur ce Mac ?' },
  fix: 'Choisissez l’onglet de nouveau, et activez son audio dans la même fenêtre.',
  notes: { writing: 'Écriture du résumé', failed: 'Ça n’a pas marché. Tous les mots sont en dessous.', ended: 'Ce que vous avez regardé', another: 'Une autre vidéo', sign: 'Me signer le résumé', fileName: 'Sous-titres', notKept: 'Ces mots ne sont gardés que si vous le voulez.' },
}
