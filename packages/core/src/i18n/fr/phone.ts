import type { PhoneWords } from '../phone'

export const fr: PhoneWords = {
  about: 'Signez, c’est écrit. Recevez l’anglais en signes. Mettez les mots sous une vidéo où vous signez.',
  menu: 'La mettre sur votre téléphone',
  title: 'Gardez-la sur votre téléphone',
  body: 'Elle s’ouvre comme une app, prête pour vos signes.',
  fresh: 'Elle s’ouvre comme une app. Ce que vous avez gardé reste dans ce navigateur.',
  share: 'Elle s’ouvre comme une app, et vous pouvez lui partager des vidéos et des messages.',
  add: 'L’ajouter',
  later: 'Pas maintenant',
  close: 'Compris',
  presses: { dots: 'Les trois points', share: 'Partager', more: 'En voir plus', plus: 'Sur l’écran d’accueil', add: 'Ajouter', install: 'Ajouter l’application à l’écran d’accueil' },
  how: 'Appuyez sur ces boutons, l’un après l’autre',
  elsewhere: (browser) => `Cette page est ouverte dans une autre app. Ouvrez-la dans ${browser} pour l’ajouter.`,
}
