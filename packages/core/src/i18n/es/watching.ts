import type { Watched, WatchingWords } from '../watching'

export const es: WatchingWords = {
  offer: '¿Subtítulos para esto?',
  offerBody: 'Lo que se dice se escribe aquí, y cualquier parte te la dicen en señas.',
  yes: 'Ver subtítulos',
  signPart: 'Esto en señas',
  orPress: 'O pulsa una línea.',
  anyLine: 'Pulsa una línea para verla en señas.',
  stopHer: 'Parar',
  keep: 'Guardar las palabras',
  isKept: 'Guardado',
  open: 'Abrir',
  off: 'Sin subtítulos',
  sum: 'Resumirlo',
}

/** What a call says otherwise. */
export const watched: Watched = {
  title: 'Subtítulos',
  first: 'Lo que se diga sale aquí.',
  onTop: 'Dejar sobre el video',
  goes: 'OpenAI solo las recibe si pides notas. Pueden guardarlas 30 días.',
  asking: { share: 'Elige la pestaña del video y activa su sonido' },
  check: { share: '¿Se está reproduciendo? Si es así, termina y elige su pestaña otra vez con el sonido activado.', mac: '¿Se está reproduciendo en esta Mac?' },
  fix: 'Elige la pestaña otra vez y activa su sonido en esa misma ventana.',
  notes: { writing: 'Resumiéndolo', failed: 'No funcionó. Abajo está cada palabra.', ended: 'Lo que viste', another: 'Otro video', sign: 'Dime el resumen en señas', fileName: 'Subtítulos', notKept: 'Estas palabras no se guardan si no quieres.' },
}
