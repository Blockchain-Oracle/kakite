import type { PhoneWords } from '../phone'

export const es: PhoneWords = {
  about: 'Dilo en señas y queda escrito. Recibe el inglés en señas. Pon las palabras bajo un video tuyo en señas.',
  menu: 'Ponla en tu teléfono',
  title: 'Tenla en tu teléfono',
  body: 'Se abre como una app, lista para tus señas.',
  fresh: 'Se abre como una app. Lo que guardaste se queda en este navegador.',
  share: 'Se abre como una app, y puedes compartirle videos y mensajes.',
  add: 'Agregar',
  later: 'Ahora no',
  close: 'Entendido',
  presses: { dots: 'Los tres puntos', share: 'Compartir', more: 'Ver más', plus: 'Agregar a Inicio', add: 'Agregar', install: 'Agregar app a la pantalla de inicio' },
  how: 'Pulsa estos, uno tras otro',
  elsewhere: (browser) => `Esta página está abierta dentro de otra app. Ábrela en ${browser} para agregarla.`,
}
