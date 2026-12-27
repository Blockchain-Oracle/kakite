import type { RunningWords } from '../running'

export const es: RunningWords = {
  line: {
    offline: 'Sin conexión. Lo guardado está aquí.',
    server: 'Servidor caído. Lo guardado está aquí.',
    signing: 'No se pueden leer señas ahora. No eres tú.',
    used: 'Se acabaron las señas de hoy. Escribe.',
    writing: 'El inglés sale sin corregir por ahora.',
  },
  title: '¿Está funcionando?',
  looking: 'Mirando…',
  all: 'Todo funciona.',
  some: 'No todo. Esto es lo que puedes hacer.',
  unsure: 'No sabemos de ninguna falla. Falta comprobar algunas partes.',
  works: 'Funciona',
  isDown: 'No funciona',
  part: 'En parte',
  used: 'Agotado por hoy',
  unknown: 'Sin comprobar',
  help: 'Guías y soluciones',
  tell: 'Cuéntanos qué pasó',
  makers: 'Sign-Speak lee las señas y te las hace. OpenAI corrige las palabras. Lo sabemos por lo último que les pedimos.',
  parts: {
    sign: { noServer: 'Puedes escribir y copiar. No se pierde nada de lo guardado.', noSigning: 'Escríbelo. Se corrige igual, y lo demás se hace igual.', noWriting: 'Tus palabras salen como se leyeron. Las tareas y las respuestas esperan.' },
    read: { noServer: 'El inglés que pegaste sigue aquí.', noSigning: 'Puedes leer el inglés y pulsar una palabra para saber qué significa.', noWriting: 'Las cartas en inglés se te siguen haciendo en señas. Las fotos y las preguntas esperan.' },
    videos: { noServer: 'Los videos que guardaste se abren igual.', noSigning: 'Los que ya están se abren igual. Los nuevos esperan.', noWriting: undefined },
    calls: { noServer: 'Las llamadas que guardaste siguen aquí.', noSigning: 'Las llamadas que guardaste siguen aquí.', noWriting: 'Lo que dice la gente se sigue escribiendo. Las notas esperan.' },
    kept: { noServer: undefined, noSigning: undefined, noWriting: undefined },
  },
}
