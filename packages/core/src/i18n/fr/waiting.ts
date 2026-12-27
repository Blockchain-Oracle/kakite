import { MOST_NAMED } from '../lists.ts'
import type { WaitingWords } from '../waiting'

const PERSONNES = ['Personne', 'Une personne', 'Deux personnes', 'Trois personnes', 'Quatre personnes', 'Cinq personnes', 'Six personnes', 'Sept personnes', 'Huit personnes']
const CHOSES = ['', 'Une chose', 'Deux choses', 'Trois choses', 'Quatre choses', 'Cinq choses', 'Six choses', 'Sept choses', 'Huit choses']
const et = new Intl.ListFormat('fr', { type: 'conjunction' })

export const fr: WaitingWords = {
  title: 'Ce qui vous attend',
  headline: (names, waiting) => {
    const [first = ''] = names
    if (names.length === 0) return 'Personne de nouveau n’a écrit.'
    if (names.length === 1) return waiting.length === 0 ? `${first} a écrit. Pas de réponse attendue.` : `${first} a écrit et attend une réponse.`
    const wrote = `${PERSONNES[names.length] ?? names.length} ont écrit.`
    if (waiting.length === 0) return `${wrote} Personne n’attend de réponse.`
    if (waiting.length === names.length) return `${wrote} ${names.length === 2 ? 'Les deux' : 'Toutes'} attendent une réponse.`
    // Not "seul Sam": that word would have to know whether Sam is a man.
    return `${wrote} ${et.format(waiting)} ${waiting.length === 1 ? 'attend' : 'attendent'} une réponse.`
  },
  day: (many) => `${CHOSES[many] ?? `${many} choses`} aujourd’hui.`,
  today: 'Aujourd’hui',
  allDay: 'Toute la journée',
  more: (many) => `et ${many} de plus`,
  alreadyOn: (what, time) => `Vous avez déjà « ${what} » à ${time}.`,
  answer: 'Répondre',
  answerTo: (who) => `Répondre à ${who}`,
  open: 'L’ouvrir dans Mail',
  others: (names) => (names.length > MOST_NAMED ? `${names.length} autres personnes ont écrit aussi` : `${et.format(names)} ${names.length === 1 ? 'a' : 'ont'} écrit aussi`),
  looking: 'Lecture de vos e-mails',
  look: 'Chercher de nouveaux e-mails',
  lookedAt: (time) => `Vu à ${time}`,
  toMe: 'Me le signer',
  failed: { closed: 'Mail n’est pas ouvert.', notAllowed: 'Votre Mac ne laisse pas Kakite regarder dans Mail.', empty: 'Mail n’a pas encore de compte sur ce Mac.', slow: 'Mail a mis trop de temps à répondre.', failed: 'Mail n’a pas répondu.', sorting: 'Impossible de voir qui attend une réponse pour le moment.' },
  again: 'Réessayer',
  notOpened: 'Mail n’a pas ouvert ce message.',
  apps: {
    title: 'Vos apps',
    calendar: {
      name: 'Regarder dans mon calendrier',
      off: 'C’est peut-être dans votre calendrier.',
      body: 'Pour dire ce que vous avez prévu, et si vous êtes libre. Ce qui répond à votre question va à OpenAI avec elle, et nous ne le gardons pas.',
      failed: 'Votre calendrier ne s’est pas ouvert.',
    },
    mail: {
      name: 'Regarder dans Mail',
      off: 'C’est peut-être dans vos e-mails.',
      body: 'Pour voir qui attend une réponse, une fois par jour et quand vous demandez. Les derniers messages de vraies personnes vont à OpenAI, et nous ne les gardons pas. Rien n’est jamais envoyé ni supprimé.',
      failed: 'Mail n’a pas répondu.',
      only: 'C’est l’app Mail de votre Mac. Elle ne voit pas les e-mails que vous n’ouvrez que dans un navigateur.',
    },
    turnOn: 'L’activer',
    asking: 'Votre Mac vous pose la question',
    refused: 'Votre Mac ne l’a pas encore autorisé.',
    openPane: 'Ouvrir les réglages de votre Mac',
    empty: 'Mail n’a pas encore de compte sur ce Mac. Ajoutez d’abord le vôtre là-bas.',
    openMail: 'Ouvrir Mail',
    notOn: 'Ça n’a pas marché. Réessayez.',
  },
}
