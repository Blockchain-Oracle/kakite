import type { RunningWords } from '../running'

export const fr: RunningWords = {
  line: {
    offline: 'Pas de connexion. Vos textes sont ici.',
    server: 'Notre serveur est en panne. Vos textes sont ici.',
    signing: 'La lecture des signes est en panne.',
    used: 'Signes du jour épuisés. Vous pouvez taper.',
    writing: 'L’anglais arrive sans correction.',
  },
  title: 'Est-ce que ça marche ?',
  looking: 'Vérification…',
  all: 'Tout marche.',
  some: 'Pas tout. Voici ce que vous pouvez faire.',
  unsure: 'Aucune panne connue. Certaines parties restent à vérifier.',
  works: 'Marche',
  isDown: 'En panne',
  part: 'En partie',
  used: 'Épuisé pour aujourd’hui',
  unknown: 'Pas encore vérifié',
  help: 'Guides et solutions',
  tell: 'Dites-⁠nous ce qui s’est passé',
  makers: 'Sign-Speak lit les signes, et signe pour vous. OpenAI corrige les mots. Nous le savons d’après nos dernières demandes.',
  parts: {
    sign: { noServer: 'Vous pouvez taper et copier. Rien de ce que vous avez gardé n’est perdu.', noSigning: 'Tapez. C’est toujours corrigé, et le reste se fait toujours.', noWriting: 'Vos mots arrivent tels qu’ils ont été lus. Les choses à faire et les réponses attendent.' },
    read: { noServer: 'L’anglais que vous avez collé reste ici.', noSigning: 'Vous pouvez toujours lire l’anglais, et appuyer sur un mot pour son sens.', noWriting: 'Les lettres en anglais vous sont toujours signées. Les photos et les questions attendent.' },
    videos: { noServer: 'Les vidéos gardées s’ouvrent toujours.', noSigning: 'Celles qui sont finies s’ouvrent toujours. Les nouvelles attendent.', noWriting: undefined },
    calls: { noServer: 'Les appels gardés sont toujours là.', noSigning: 'Les appels gardés sont toujours là.', noWriting: 'Ce que les gens disent s’écrit toujours. Les notes attendent.' },
    kept: { noServer: undefined, noSigning: undefined, noWriting: undefined },
  },
}
