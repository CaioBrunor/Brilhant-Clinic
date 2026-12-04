import { describe, expect, it, vi } from 'vitest'
import {
  PHOTO_BACKGROUND,
  PHOTO_MAX_BYTES,
  PHOTO_MIN_SIDE,
  PHOTO_QUALITY,
  PHOTO_SIZE,
  PhotoError,
  prepareProfilePhoto,
  squareCrop,
} from './profilePhoto.js'

const fileOf = (type, size = 1000) => ({ type, size })

/** Canvas de mentira: guarda o que foi desenhado e entrega um Blob no `toBlob`. */
function fakeCanvas({ delivers = true } = {}) {
  const calls = []
  const context = {
    fillStyle: null,
    imageSmoothingQuality: null,
    fillRect: (...args) => calls.push(['fillRect', context.fillStyle, ...args]),
    drawImage: (...args) => calls.push(['drawImage', ...args]),
  }
  const canvas = {
    width: 0,
    height: 0,
    getContext: (kind) => (kind === '2d' ? context : null),
    toBlob: vi.fn((callback, type) => callback(delivers ? new Blob(['jpeg'], { type }) : null)),
  }
  // Quem cria o canvas dá o tamanho: o teste confere que a função pediu 256.
  const createCanvas = vi.fn((size) => {
    canvas.width = size
    canvas.height = size

    return canvas
  })

  return { canvas, context, calls, createCanvas }
}

const decoded = (width, height) => ({ source: { id: 'imagem' }, width, height, release: vi.fn() })

describe('squareCrop', () => {
  it('paisagem: o quadrado central, cortando dos lados', () => {
    expect(squareCrop(400, 200)).toEqual({ sx: 100, sy: 0, side: 200 })
  })

  it('retrato: o quadrado central, cortando em cima e embaixo', () => {
    expect(squareCrop(200, 400)).toEqual({ sx: 0, sy: 100, side: 200 })
  })

  it('quadrada: a imagem inteira', () => {
    expect(squareCrop(300, 300)).toEqual({ sx: 0, sy: 0, side: 300 })
  })

  it('tamanho ímpar: arredonda para baixo, sem meio pixel', () => {
    expect(squareCrop(301, 200)).toEqual({ sx: 50, sy: 0, side: 200 })
  })
})

describe('prepareProfilePhoto', () => {
  it('corta o quadrado central e reduz para 256 x 256 em JPEG de qualidade 0,85', async () => {
    const { canvas, context, calls, createCanvas } = fakeCanvas()
    const image = decoded(600, 400)

    const blob = await prepareProfilePhoto(fileOf('image/png'), { decode: async () => image, createCanvas })

    expect(canvas.width).toBe(PHOTO_SIZE)
    expect(canvas.height).toBe(PHOTO_SIZE)
    expect(PHOTO_SIZE).toBe(256)
    expect(context.imageSmoothingQuality).toBe('high')
    // O fundo vem antes da imagem: PNG e WebP com transparência não viram preto no JPEG.
    expect(calls).toEqual([
      ['fillRect', PHOTO_BACKGROUND, 0, 0, 256, 256],
      ['drawImage', image.source, 100, 0, 400, 400, 0, 0, 256, 256],
    ])
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', PHOTO_QUALITY)
    expect(PHOTO_QUALITY).toBe(0.85)
    expect(blob.type).toBe('image/jpeg')
  })

  it('desenha a fonte inteira com o recorte central no retrato', async () => {
    const { context, createCanvas } = fakeCanvas()
    const drawImage = vi.spyOn(context, 'drawImage')
    const image = decoded(300, 500)

    await prepareProfilePhoto(fileOf('image/jpeg'), { decode: async () => image, createCanvas })

    expect(drawImage).toHaveBeenCalledWith(image.source, 0, 100, 300, 300, 0, 0, 256, 256)
  })

  it('libera a imagem decodificada, com sucesso ou não', async () => {
    const ok = decoded(300, 300)
    await prepareProfilePhoto(fileOf('image/webp'), { decode: async () => ok, createCanvas: fakeCanvas().createCanvas })
    expect(ok.release).toHaveBeenCalledTimes(1)

    const small = decoded(100, 100)
    await expect(
      prepareProfilePhoto(fileOf('image/webp'), { decode: async () => small, createCanvas: fakeCanvas().createCanvas }),
    ).rejects.toBeInstanceOf(PhotoError)
    expect(small.release).toHaveBeenCalledTimes(1)
  })

  it('aceita o menor lado de exatamente 128 px e recusa 127', async () => {
    const { createCanvas } = fakeCanvas()
    expect(PHOTO_MIN_SIDE).toBe(128)

    await expect(
      prepareProfilePhoto(fileOf('image/jpeg'), { decode: async () => decoded(128, 900), createCanvas }),
    ).resolves.toBeInstanceOf(Blob)

    await expect(
      prepareProfilePhoto(fileOf('image/jpeg'), { decode: async () => decoded(127, 900), createCanvas }),
    ).rejects.toMatchObject({ code: 'tooSmall' })
    await expect(
      prepareProfilePhoto(fileOf('image/jpeg'), { decode: async () => decoded(900, 127), createCanvas }),
    ).rejects.toMatchObject({ code: 'tooSmall' })
  })

  it.each(['application/pdf', 'image/gif', 'image/svg+xml', 'text/plain', ''])(
    'recusa o tipo "%s" sem decodificar',
    async (type) => {
      const decode = vi.fn()

      await expect(prepareProfilePhoto(fileOf(type), { decode })).rejects.toMatchObject({ code: 'notImage' })
      expect(decode).not.toHaveBeenCalled()
    },
  )

  it('recusa arquivo acima de 20 MB sem decodificar', async () => {
    const decode = vi.fn()

    await expect(
      prepareProfilePhoto(fileOf('image/jpeg', PHOTO_MAX_BYTES + 1), { decode }),
    ).rejects.toMatchObject({ code: 'tooLarge' })
    expect(PHOTO_MAX_BYTES).toBe(20 * 1024 * 1024)
    expect(decode).not.toHaveBeenCalled()
  })

  it('aceita arquivo de exatamente 20 MB', async () => {
    const { createCanvas } = fakeCanvas()

    await expect(
      prepareProfilePhoto(fileOf('image/jpeg', PHOTO_MAX_BYTES), { decode: async () => decoded(300, 300), createCanvas }),
    ).resolves.toBeInstanceOf(Blob)
  })

  it('imagem que o aparelho não abre (HEIC fora do Safari, arquivo corrompido)', async () => {
    const decode = async () => {
      throw new Error('não decodifica')
    }

    await expect(prepareProfilePhoto(fileOf('image/jpeg'), { decode })).rejects.toMatchObject({ code: 'unreadable' })
  })

  it('canvas que não entrega o JPEG conta como imagem que o aparelho não abre', async () => {
    const { createCanvas } = fakeCanvas({ delivers: false })

    await expect(
      prepareProfilePhoto(fileOf('image/jpeg'), { decode: async () => decoded(300, 300), createCanvas }),
    ).rejects.toMatchObject({ code: 'unreadable' })
  })

  it('o erro é um PhotoError com o código que a tela traduz em texto', async () => {
    const error = await prepareProfilePhoto(fileOf('image/gif'), {}).catch((caught) => caught)

    expect(error).toBeInstanceOf(PhotoError)
    expect(error).toBeInstanceOf(Error)
    expect(error.code).toBe('notImage')
  })
})
