import { MOST_NAMED } from '../lists.ts'
import type { WaitingWords } from '../waiting'

const PERSONAS = ['Nadie', 'Una persona', 'Dos personas', 'Tres personas', 'Cuatro personas', 'Cinco personas', 'Seis personas', 'Siete personas', 'Ocho personas']
const COSAS = ['', 'Una cosa', 'Dos cosas', 'Tres cosas', 'Cuatro cosas', 'Cinco cosas', 'Seis cosas', 'Siete cosas', 'Ocho cosas']
const y = new Intl.ListFormat('es', { type: 'conjunction' })

export const es: WaitingWords = {
  title: 'Lo que te espera',
  headline: (names, waiting) => {
    const [first = ''] = names
    if (names.length === 0) return 'Nadie nuevo escribió.'
    if (names.length === 1) return waiting.length === 0 ? `${first} escribió. No espera respuesta.` : `${first} escribió y espera respuesta.`
    const wrote = `${PERSONAS[names.length] ?? names.length} escribieron.`
    if (waiting.length === 0) return `${wrote} Nadie espera respuesta.`
    if (waiting.length === names.length) return `${wrote} ${names.length === 2 ? 'Las dos esperan' : 'Todas esperan'} respuesta.`
    return `${wrote} ${waiting.length === 1 ? `Solo ${waiting[0]} espera` : `${y.format(waiting)} esperan`} respuesta.`
  },
  day: (many) => `${COSAS[many] ?? `${many} cosas`} para hoy.`,
  today: 'Hoy',
  allDay: 'Todo el día',
  more: (many) => `y ${many} más`,
  alreadyOn: (what, time) => `Ya tienes «${what}» a las ${time}.`,
  answer: 'Responder',
  answerTo: (who) => `Responder a ${who}`,
  open: 'Abrirlo en Mail',
  others: (names) => (names.length > MOST_NAMED ? `Otras ${names.length} personas también escribieron` : `${y.format(names)} también ${names.length === 1 ? 'escribió' : 'escribieron'}`),
  looking: 'Mirando tu correo',
  look: 'Buscar correo nuevo',
  lookedAt: (time) => `Visto a las ${time}`,
  toMe: 'Dímelo en señas',
  failed: { closed: 'Mail no está abierto.', notAllowed: 'Tu Mac no deja que Kakite mire en Mail.', empty: 'Mail en esta Mac todavía no tiene una cuenta.', slow: 'Mail tardó demasiado en responder.', failed: 'Mail no respondió.', sorting: 'No pudimos ver quién espera respuesta ahora.' },
  again: 'Intentar otra vez',
  notOpened: 'Mail no abrió ese mensaje.',
  apps: {
    title: 'Tus apps',
    calendar: {
      name: 'Mirar en mi calendario',
      off: 'Puede que esté en tu calendario.',
      body: 'Así puede decirte qué tienes y si estás libre. Lo que va con tu pregunta se envía a OpenAI, y no lo guardamos.',
      failed: 'Tu calendario no se abrió.',
    },
    mail: {
      name: 'Mirar en Mail',
      off: 'Puede que esté en tu correo.',
      body: 'Para ver quién espera respuesta, una vez al día y cuando preguntas. Los mensajes más nuevos de personas van a OpenAI, y no los guardamos. Nunca envía ni borra nada.',
      failed: 'Mail no respondió.',
      only: 'Es la app Mail de tu Mac. No ve el correo que solo abres en un navegador.',
    },
    turnOn: 'Activar',
    asking: 'Tu Mac te está preguntando',
    refused: 'Tu Mac todavía no lo permite.',
    openPane: 'Abrir los ajustes de tu Mac',
    empty: 'Mail en esta Mac todavía no tiene una cuenta. Agrega la tuya ahí primero.',
    openMail: 'Abrir Mail',
    notOn: 'No funcionó. Intenta otra vez.',
  },
}
