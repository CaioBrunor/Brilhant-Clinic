/*
 * Movimento da figura do hero (WebGL 1, sem dependências).
 *
 * Um canvas desenha a mesma imagem da <img> com um shader que aplica três
 * efeitos lentos e sutis, para a foto parecer viva (cinemagraph):
 *   1. cabelo: uma onda que desce pelas mechas, guiada pela máscara do cabelo;
 *   2. respiração: zoom muito leve da figura inteira;
 *   3. luz: realce dos pontos claros, no ritmo dos raios do fundo.
 * Todos valem zero em t = 0, para a troca da <img> pelo canvas não dar salto.
 * O código não depende do que a imagem mostra, só dos arquivos de imagem e máscara.
 * A imagem pode ser mais larga que alta (a do hero tem a mão numa faixa à direita):
 * as distâncias são medidas pela altura, e o shader recebe a proporção (uAspect).
 *
 * O laço de quadros (createFrameLoop) também move os raios do fundo (heroRays.js):
 * figura e raios mudam no mesmo quadro, 30 vezes por segundo.
 */
import { RAY_LAYERS } from './heroRays.js'

/**
 * Parâmetros do movimento. Tempos em segundos; distâncias em fração da ALTURA da imagem,
 * nos dois eixos (x a partir da borda esquerda): a faixa da mão, à direita, não muda nada.
 */
export const MOTION = {
  // Cabelo: amplitude nas pontas (máscara = 1), ~7 px na escala de 1024.
  hairAmplitude: 7 / 1024,
  // Onda principal, que desce pelas mechas (a fase depende de y - tempo).
  mainPeriod: 7,
  mainWavelength: 0.6,
  mainWeight: 0.7,
  // Ondulação secundária, menor e mais rápida, em sentido contrário.
  sidePeriod: 4.3,
  sideWavelength: 0.27,
  sidePhase: 1.3,
  sideWeight: 0.3,
  // Tempo para o movimento do cabelo crescer de zero até a amplitude cheia.
  rampSeconds: 4,
  // Respiração: escala entre 1 e 1 + breathScale, em torno do pivô (x, y) da imagem.
  breathScale: 0.008,
  breathPeriod: 7,
  breathPivot: [0.55, 1],
  // Luz: aumento de até lightBoost nos pontos claros, conforme a intensidade dos raios
  // (ver lightLevelFromOpacities).
  // Era 0,07; reduzido para 0,06 em 2026-11-17 e para 0,04 em 2026-11-18, junto dos
  // feixes, para não ofuscar a figura.
  lightBoost: 0.04,
  lightLuminanceLow: 0.45,
  lightLuminanceHigh: 0.85,
}

/**
 * Espera, em ms, antes de preparar o WebGL. Preparar o contexto e enviar as imagens
 * trava a página por alguns décimos de segundo; depois da abertura do hero (a mais
 * longa, a da órbita do título, termina em 2,9 s) nada visível depende disso.
 */
export const FIGURE_START_DELAY_MS = 3000

// Faixa de opacidade das camadas de raios (heroRays.js).
const RAY_OPACITIES = RAY_LAYERS.flatMap(({ from, to }) => [from.opacity, to.opacity])
const RAYS_OPACITY_MIN = Math.min(...RAY_OPACITIES)
const RAYS_OPACITY_MAX = Math.max(...RAY_OPACITIES)

/** Quadros por segundo máximos: o movimento é lento e 30 fps corta o custo de GPU. */
const FRAME_RATE = 30
/** Maior avanço de tempo por quadro, em ms: ao voltar de uma pausa o tempo não pula. */
const MAX_FRAME_DELTA = 100
/** Folga, em ms, para o jitter do requestAnimationFrame não derrubar a taxa. */
const FRAME_TOLERANCE = 4
/**
 * Entre dois quadros o laço dorme num timer e acorda este tanto antes do próximo, em ms,
 * para pedi-lo à tela. Sem o timer, pediria um quadro a cada atualização do monitor (até
 * 165 por segundo) só para descartar quase todos.
 */
const WAKE_AHEAD_MS = 10
/** Intervalo, em ms, entre as consultas à compilação do shader em segundo plano. */
const SHADER_POLL_MS = 16

const WEBGL_OPTIONS = { alpha: false, antialias: false, powerPreference: 'low-power' }

/**
 * Tamanho do buffer de desenho: tamanho CSS vezes a densidade de pixels, sem passar
 * da resolução da imagem carregada (640 ou 1024), que não ganharia nitidez.
 */
export function bufferSize({ cssWidth, cssHeight, pixelRatio, sourceWidth }) {
  const width = Math.max(1, Math.min(Math.round(cssWidth * pixelRatio), sourceWidth))
  const height = Math.max(1, Math.round((width * cssHeight) / Math.max(cssWidth, 1)))

  return { width, height }
}

/**
 * Relógio do movimento. `tick(agora em ms)` diz se há quadro a desenhar e em que
 * instante (em segundos). O tempo só avança entre quadros consecutivos; depois de
 * `suspend()` o primeiro quadro retoma do mesmo instante, sem salto.
 */
export function createMotionClock({
  frameRate = FRAME_RATE,
  maxDelta = MAX_FRAME_DELTA,
  tolerance = FRAME_TOLERANCE,
} = {}) {
  const frameInterval = 1000 / frameRate
  let lastDrawn = null
  let elapsed = 0

  return {
    tick(now) {
      if (lastDrawn === null) {
        lastDrawn = now
        return { draw: true, time: elapsed / 1000 }
      }

      const delta = now - lastDrawn
      if (delta < frameInterval - tolerance) {
        return { draw: false, time: elapsed / 1000 }
      }

      lastDrawn = now
      elapsed += Math.min(delta, maxDelta)
      return { draw: true, time: elapsed / 1000 }
    },
    suspend() {
      lastDrawn = null
    },
  }
}

/**
 * Laço de quadros do hero, a ~30 por segundo. `onFrame(tempo)` recebe o tempo do
 * movimento em segundos, que só corre enquanto o laço roda (ver createMotionClock).
 * Agendamento injetável, para os testes. Devolve { start, stop }.
 */
export function createFrameLoop({
  onFrame,
  frameRate = FRAME_RATE,
  requestFrame = (callback) => requestAnimationFrame(callback),
  cancelFrame = (id) => cancelAnimationFrame(id),
  setTimer = (callback, ms) => setTimeout(callback, ms),
  clearTimer = (id) => clearTimeout(id),
}) {
  const clock = createMotionClock({ frameRate })
  const sleepMs = Math.max(0, 1000 / frameRate - WAKE_AHEAD_MS)
  let frameId = null
  let timerId = null
  let running = false

  function frame(now) {
    frameId = null
    const { draw, time } = clock.tick(now)

    if (!draw) {
      frameId = requestFrame(frame)
      return
    }

    // Agenda o próximo antes de desenhar: um erro neste quadro não para o laço.
    timerId = setTimer(wake, sleepMs)
    onFrame(time)
  }

  function wake() {
    timerId = null
    frameId = requestFrame(frame)
  }

  return {
    start() {
      if (running) {
        return
      }

      running = true
      frameId = requestFrame(frame)
    },
    stop() {
      if (!running) {
        return
      }

      running = false
      if (frameId !== null) {
        cancelFrame(frameId)
      }
      if (timerId !== null) {
        clearTimer(timerId)
      }
      frameId = null
      timerId = null
      clock.suspend()
    },
  }
}

/**
 * Intensidade da luz sobre a figura, de 0 a 1, a partir da opacidade atual de cada
 * camada de raios. Assim a luz na figura sobe e desce junto com os raios. Devolve
 * null quando não há valor válido para ler.
 */
export function lightLevelFromOpacities(opacities) {
  const valid = opacities.filter(Number.isFinite)
  if (valid.length === 0) {
    return null
  }

  const range = RAYS_OPACITY_MAX - RAYS_OPACITY_MIN
  const levels = valid.map((opacity) =>
    Math.min(1, Math.max(0, (opacity - RAYS_OPACITY_MIN) / range)),
  )

  return levels.reduce((sum, level) => sum + level, 0) / levels.length
}

export function isWebGLAvailable() {
  return typeof window !== 'undefined' && 'WebGLRenderingContext' in window
}

/**
 * Se vale animar a figura: não com "economia de dados" ligada. Memória e núcleos do aparelho
 * não entram: o Brave (e outros navegadores com proteção contra rastreamento) informa valores
 * sorteados. Quem decide se o aparelho aguenta é o ritmo real do laço (createFrameHealth).
 */
export function canAnimateFigure(nav = globalThis.navigator) {
  return !nav?.connection?.saveData
}

/**
 * A vigia do ritmo só começa depois disto, em ms: a abertura do hero e a entrada da figura
 * (FIGURE_START_DELAY_MS) são o trecho mais pesado e não dizem nada do aparelho.
 */
export const HEALTH_GRACE_MS = 6000

/** Abaixo deste ritmo real, em quadros por segundo, o aparelho não está dando conta. */
const MIN_HEALTHY_FPS = 18

/**
 * Vigia o ritmo real do laço: guarda os últimos intervalos entre quadros e, com a amostra
 * cheia, diz se a mediana passou do limite (aparelho fraco ou sobrecarregado). A mediana
 * ignora travadas isoladas. `reset()` recomeça a contagem (ao retomar o laço).
 */
export function createFrameHealth({ samples = 30, maxMedianMs = 1000 / MIN_HEALTHY_FPS } = {}) {
  let last = null
  let intervals = []

  return {
    /** Registra um quadro (ms) e devolve false quando o ritmo está ruim. */
    record(now) {
      if (last !== null) {
        intervals.push(now - last)
        if (intervals.length > samples) {
          intervals.shift()
        }
      }
      last = now

      if (intervals.length < samples) {
        return true
      }

      const sorted = [...intervals].sort((a, b) => a - b)
      return sorted[Math.floor(sorted.length / 2)] <= maxMedianMs
    },
    reset() {
      last = null
      intervals = []
    },
  }
}

function glFloat(value) {
  return Number.isInteger(value) ? value.toFixed(1) : String(value)
}

function glVec2([x, y]) {
  return `vec2(${glFloat(x)}, ${glFloat(y)})`
}

const VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  // uv com origem no canto superior esquerdo, como a imagem (y cresce para baixo).
  vUv = vec2(aPosition.x * 0.5 + 0.5, 0.5 - aPosition.y * 0.5);
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uImage;
uniform sampler2D uMask;
uniform float uTime;
// Altura dividida pela largura da imagem: converte distâncias medidas pela altura em x de uv.
uniform float uAspect;
// Intensidade dos raios do fundo, de 0 a 1 (lightLevelFromOpacities).
uniform float uLight;
varying vec2 vUv;

const float TAU = 6.28318530718;

void main() {
  // Respiração: zoom sempre >= 1 em torno do pivô, então nunca amostra fora da textura.
  float breath = 0.5 - 0.5 * cos(TAU * uTime / ${glFloat(MOTION.breathPeriod)});
  float scale = 1.0 + ${glFloat(MOTION.breathScale)} * breath;
  vec2 pivot = ${glVec2(MOTION.breathPivot)} * vec2(uAspect, 1.0);
  vec2 uv = pivot + (vUv - pivot) / scale;

  // Cabelo: deslocamento horizontal, guiado pela máscara (0 = parado, 1 = máximo).
  float hair = texture2D(uMask, uv).r;
  float mainWave = sin(TAU * (uv.y / ${glFloat(MOTION.mainWavelength)} - uTime / ${glFloat(MOTION.mainPeriod)}));
  float sideWave = sin(TAU * (uv.y / ${glFloat(MOTION.sideWavelength)} + uTime / ${glFloat(MOTION.sidePeriod)}) + ${glFloat(MOTION.sidePhase)});
  float ramp = smoothstep(0.0, ${glFloat(MOTION.rampSeconds)}, uTime);
  float offset = (${glFloat(MOTION.mainWeight)} * mainWave + ${glFloat(MOTION.sideWeight)} * sideWave)
    * ${glFloat(MOTION.hairAmplitude)} * uAspect * hair * ramp;

  vec3 color = texture2D(uImage, uv + vec2(offset, 0.0)).rgb;

  // Luz: realce dos pontos claros, junto com os raios. Entra com a mesma rampa do
  // cabelo, para a troca da <img> pelo canvas não dar salto de brilho.
  float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float highlight = smoothstep(${glFloat(MOTION.lightLuminanceLow)}, ${glFloat(MOTION.lightLuminanceHigh)}, luminance);
  color *= 1.0 + ${glFloat(MOTION.lightBoost)} * uLight * ramp * highlight;

  gl_FragColor = vec4(color, 1.0);
}
`

/* Sem conferir COMPILE_STATUS aqui: cada consulta faria a página esperar a compilação.
   Erros de compilação aparecem no LINK_STATUS, com os registros de cada shader. */
function compileShader(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)

  return shader
}

/** Com KHR_parallel_shader_compile, espera a compilação em segundo plano sem travar a página. */
async function programSettled(gl, program, parallel) {
  if (!parallel) {
    return
  }

  while (!gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
    await new Promise((resolve) => setTimeout(resolve, SHADER_POLL_MS))
  }
}

function bindTexture(gl, texture, unit) {
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D, texture)
}

function createTexture(gl, unit, source) {
  const texture = gl.createTexture()
  bindTexture(gl, texture, unit)
  // Texturas de tamanho qualquer (NPOT) no WebGL 1: sem repetição e sem mipmap.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)

  return texture
}

/**
 * Prepara o desenho da figura no canvas. Rejeita se o WebGL não estiver disponível ou
 * falhar (liberando o que já tinha criado); quem chama mantém a <img> nesse caso.
 * `onFailure` avisa de falhas posteriores (contexto perdido).
 *
 * `image` e `mask` precisam estar carregadas. Devolve { render, resize, destroy }:
 * `render(tempo, luz)` desenha o instante `tempo` (segundos desde a entrada da figura)
 * com a intensidade `luz` dos raios (0 a 1).
 */
export async function createHeroMotion({ canvas, image, mask, onFailure }) {
  const gl = canvas.getContext('webgl', WEBGL_OPTIONS)
  if (!gl) {
    throw new Error('WebGL indisponível')
  }

  let vertexShader = null
  let fragmentShader = null
  let program = null
  let quad = null
  let imageTexture = null
  let maskTexture = null
  let timeUniform = null
  let lightUniform = null
  let downscaler = null
  let downscalerFailed = false
  let currentTime = 0
  let currentLight = 0
  let destroyed = false

  function releaseResources() {
    gl.deleteTexture(imageTexture)
    gl.deleteTexture(maskTexture)
    gl.deleteBuffer(quad)
    gl.deleteProgram(program)
    gl.deleteShader(vertexShader)
    gl.deleteShader(fragmentShader)
  }

  /**
   * Sem mipmap, reduzir a imagem na amostragem LINEAR serrilha os fios do cabelo em
   * movimento. Com o buffer menor que a imagem, ela é reduzida antes, com suavização de
   * alta qualidade num canvas 2D; se isso não for possível, usa a própria imagem.
   */
  function imageSourceFor(width, height) {
    if (width >= image.naturalWidth || downscalerFailed) {
      return image
    }

    downscaler ??= document.createElement('canvas')
    const context = downscaler.getContext('2d')
    if (!context) {
      downscalerFailed = true
      return image
    }

    downscaler.width = width
    downscaler.height = height
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, width, height)

    return downscaler
  }

  function render(time, light) {
    if (destroyed) {
      return
    }

    currentTime = time
    currentLight = light
    gl.uniform1f(timeUniform, time)
    gl.uniform1f(lightUniform, light)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  function resize() {
    if (destroyed) {
      return
    }

    const { width, height } = bufferSize({
      cssWidth: canvas.clientWidth,
      cssHeight: canvas.clientHeight,
      pixelRatio: window.devicePixelRatio || 1,
      sourceWidth: image.naturalWidth,
    })

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      gl.viewport(0, 0, width, height)
      bindTexture(gl, imageTexture, 0)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        imageSourceFor(width, height),
      )
      // Mudar o tamanho apaga o buffer: redesenha o instante atual.
      render(currentTime, currentLight)
    }
  }

  function handleContextLost(event) {
    event.preventDefault()
    onFailure?.()
  }

  function destroy() {
    if (destroyed) {
      return
    }

    destroyed = true
    canvas.removeEventListener('webglcontextlost', handleContextLost)
    releaseResources()
  }

  try {
    // Pedida antes de compilar: com ela, a compilação roda fora da thread da página.
    const parallel = gl.getExtension('KHR_parallel_shader_compile')
    vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    program = gl.createProgram()
    gl.attachShader(program, vertexShader)
    gl.attachShader(program, fragmentShader)
    gl.linkProgram(program)
    await programSettled(gl, program, parallel)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const logs = [
        gl.getShaderInfoLog(vertexShader),
        gl.getShaderInfoLog(fragmentShader),
        gl.getProgramInfoLog(program),
      ]
      throw new Error(`Falha ao preparar o shader: ${logs.filter(Boolean).join(' ')}`)
    }

    gl.useProgram(program)

    quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'aPosition')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    imageTexture = createTexture(gl, 0, image)
    maskTexture = createTexture(gl, 1, mask)
    gl.uniform1i(gl.getUniformLocation(program, 'uImage'), 0)
    gl.uniform1i(gl.getUniformLocation(program, 'uMask'), 1)
    gl.uniform1f(gl.getUniformLocation(program, 'uAspect'), image.naturalHeight / image.naturalWidth)
    timeUniform = gl.getUniformLocation(program, 'uTime')
    lightUniform = gl.getUniformLocation(program, 'uLight')

    resize()
  } catch (error) {
    destroyed = true
    releaseResources()
    throw error
  }

  canvas.addEventListener('webglcontextlost', handleContextLost)

  return { render, resize, destroy }
}
