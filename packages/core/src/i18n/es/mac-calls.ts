import type { MacWordsForCalls } from '../mac-calls'

export const es: MacWordsForCalls = {
  refused: { what: 'Tu Mac no deja que Kakite escuche.', fix: 'Activa Kakite en los ajustes de tu Mac y prueba otra vez.' },
  watch: { name: 'Un video en esta Mac', body: 'En palabras, y cualquier parte en señas.' },
  panel: {
    offer: '¿Seguir esta llamada?',
    offerBody: 'Lo que digan se escribe aquí, bajo tu cámara.',
    yes: 'Seguirla',
    no: 'Ahora no',
    never: 'No preguntar más',
    notes: 'Notas',
    answer: (keys) => `Pulsa ${keys} para responder.`,
    openSettings: 'Abrir ajustes',
    again: 'Probar otra vez',
  },
}
