import { newSeen } from './seen.ts'

// Draws the signer cut out, so they stand on whatever is behind. What comes in is one picture with two halves: the colours above, and below in
// grey how much of each point is really the signer.
const CORNERS = `attribute vec2 corner; varying vec2 at;
void main() { at = vec2(corner.x, 1.0 - corner.y); gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0); }`
// Half a point away from the middle line, or one half shows in the other. What's nearly nothing is nothing: squeezed video is never quite black.
const POINTS = `precision mediump float; uniform sampler2D picture; uniform float half_point; varying vec2 at;
void main() {
  float y = clamp(at.y * 0.5, half_point, 0.5 - half_point);
  float there = smoothstep(0.08, 0.92, texture2D(picture, vec2(at.x, y + 0.5)).r);
  gl_FragColor = vec4(texture2D(picture, vec2(at.x, y)).rgb * there, there);
}`

export type Painter = ReturnType<typeof newPainter>
export function newPainter() {
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      preserveDrawingBuffer: true,
    }),
    { seen, again } = newSeen(canvas)
  let halfPoint: WebGLUniformLocation | null = null

  function ready() {
    if (!gl) return
    const program = gl.createProgram()
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, CORNERS],
      [gl.FRAGMENT_SHADER, POINTS],
    ] as const) {
      const shader = gl.createShader(kind)
      if (!shader) return
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    const corner = gl.getAttribLocation(program, 'corner')
    gl.enableVertexAttribArray(corner)
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    halfPoint = gl.getUniformLocation(program, 'half_point')
  }
  ready()
  // A computer that slept, or one with too much to draw, takes it away and gives it back.
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault())
  canvas.addEventListener('webglcontextrestored', ready)

  return {
    seen,
    isAble: Boolean(gl),
    draw(picture: VideoFrame) {
      if (!gl || gl.isContextLost()) return
      const { displayWidth: width, displayHeight } = picture,
        height = displayHeight / 2
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
        gl.uniform1f(halfPoint, 0.5 / displayHeight)
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      again()
    },
  }
}
