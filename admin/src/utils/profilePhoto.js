/*
 * Foto de perfil da equipe (docs/design-painel-administrativo.md, 15.5): o navegador corta o quadrado
 * central, reduz para 256 x 256 e gera um JPEG pelo canvas. O canvas só leva pixels: o Exif (inclusive a
 * localização) não vai junto. O servidor valida de novo; aqui é só para a pessoa ver a prévia.
 * Nada aqui cria endereço `blob:`: a CSP de produção (`img-src 'self' data:`) o bloquearia. A prévia e o
 * plano B de decodificação usam `data:` (FileReader).
 */
export const PHOTO_SIZE = 256
// Maior tamanho mostrado: 96 px (192 px reais em tela 2x). Menos que 128 px sai borrado.
export const PHOTO_MIN_SIDE = 128
// Teto do arquivo original: a foto de um celular chega a 10 MB e é decodificada na memória do aparelho (F2).
export const PHOTO_MAX_BYTES = 20 * 1024 * 1024
export const PHOTO_QUALITY = 0.85
// champagne-100 (--color-champagne-100): PNG e WebP com transparência não viram preto no JPEG.
export const PHOTO_BACKGROUND = '#FCF1DA'
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Falha ao preparar a foto. `code` é a chave do texto em `accountContent.photo.errors`. */
export class PhotoError extends Error {
  constructor(code) {
    super(code)
    this.name = 'PhotoError'
    this.code = code
  }
}

/** O quadrado central: lado = o menor lado da imagem, centrado no outro. */
export function squareCrop(width, height) {
  const side = Math.min(width, height)

  return { sx: Math.floor((width - side) / 2), sy: Math.floor((height - side) / 2), side }
}

/** Lê um arquivo ou Blob como endereço `data:` (serve de `src` de imagem sob a CSP do painel). */
export function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/**
 * Decodifica o arquivo. `createImageBitmap` respeita a orientação do Exif (foto de celular em pé não sai
 * deitada); o plano B é uma `<img>` com o arquivo lido como `data:`. Devolve também como liberar.
 */
async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })

    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() }
  }

  const image = new Image()
  image.src = await readAsDataUrl(file)
  await image.decode()

  return { source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => {} }
}

function createSquareCanvas(size) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size

  return canvas
}

const toJpeg = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY))

/**
 * Prepara a foto escolhida: confere tipo e tamanho, decodifica, confere o menor lado, corta o quadrado
 * central e devolve um Blob JPEG de 256 x 256. Falha com `PhotoError` (`notImage`, `tooLarge`,
 * `unreadable` ou `tooSmall`). `decode` e `createCanvas` existem para os testes trocarem o navegador.
 */
export async function prepareProfilePhoto(file, { decode = decodeImage, createCanvas = createSquareCanvas } = {}) {
  if (!PHOTO_TYPES.includes(file.type)) {
    throw new PhotoError('notImage')
  }

  if (file.size > PHOTO_MAX_BYTES) {
    throw new PhotoError('tooLarge')
  }

  let image

  try {
    image = await decode(file)
  } catch {
    throw new PhotoError('unreadable')
  }

  try {
    if (Math.min(image.width, image.height) < PHOTO_MIN_SIDE) {
      throw new PhotoError('tooSmall')
    }

    const { sx, sy, side } = squareCrop(image.width, image.height)
    const canvas = createCanvas(PHOTO_SIZE)
    const context = canvas.getContext('2d')
    context.imageSmoothingQuality = 'high'
    context.fillStyle = PHOTO_BACKGROUND
    context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE)
    context.drawImage(image.source, sx, sy, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE)

    const blob = await toJpeg(canvas)

    if (!blob) {
      throw new PhotoError('unreadable')
    }

    return blob
  } finally {
    image.release()
  }
}
