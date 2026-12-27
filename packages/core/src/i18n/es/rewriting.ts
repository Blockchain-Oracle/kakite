import type { RewritingWords } from '../rewriting'

export const es: RewritingWords = {
  open: 'Reescribir',
  title: 'Dejar el texto',
  ways: { shorter: 'Breve', simpler: 'Sencillo', friendlier: 'Cercano', formal: 'Formal' },
  sign: 'Dilo en señas',
  hint: 'Di en señas qué hay que cambiar. Por ejemplo: «Pon viernes, no jueves».',
  working: 'Reescribiendo',
  signed: 'Dijiste en señas',
  now: 'Ahora',
  before: 'Antes',
  same: 'No cambió nada. Prueba otra forma.',
  lost: (facts) => `Ya no dice ${facts}.`,
  added: (facts) => `Ahora dice ${facts}. Antes no.`,
  use: 'Usar este',
  back: 'Deshacer',
  leave: 'Dejarlo como estaba',
  did: 'Reescrito.',
  trouble: {
    failed: 'No se pudo. Tu texto sigue como lo ves. Prueba otra vez.',
    offline: 'No tienes conexión. Tu texto sigue como lo ves. Prueba cuando vuelvas.',
    tooLong: 'Es demasiado largo para una vez. Elige una parte.',
    used: 'Es todo lo que se puede escribir hoy. Tu texto sigue como lo ves.',
  },
}
