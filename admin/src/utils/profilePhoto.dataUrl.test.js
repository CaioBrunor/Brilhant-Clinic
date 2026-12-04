// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepareProfilePhoto, readAsDataUrl } from './profilePhoto.js'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('readAsDataUrl', () => {
  it('lê o arquivo como endereço data: (a CSP do painel só aceita self e data: em img-src)', async () => {
    const url = await readAsDataUrl(new Blob(['bytes'], { type: 'image/jpeg' }))

    expect(url).toMatch(/^data:image\/jpeg;base64,/)
  })

  it('falha quando a leitura falha', async () => {
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function fail() {
      this.onerror?.()
    })

    await expect(readAsDataUrl(new Blob(['x']))).rejects.toBeDefined()
  })
})

describe('plano B de decodificação (sem createImageBitmap)', () => {
  it('usa a imagem lida como data:, sem criar endereço blob:', async () => {
    vi.stubGlobal('createImageBitmap', undefined)
    const createObjectURL = vi.fn()
    URL.createObjectURL = createObjectURL
    const sources = []
    vi.stubGlobal(
      'Image',
      class FakeImage {
        naturalWidth = 300
        naturalHeight = 200
        set src(value) {
          sources.push(value)
        }
        decode() {
          return Promise.resolve()
        }
      },
    )
    const canvas = {
      getContext: () => ({ fillRect() {}, drawImage() {} }),
      toBlob: (callback, type) => callback(new Blob(['jpeg'], { type })),
    }

    const blob = await prepareProfilePhoto(new File(['original'], 'foto.png', { type: 'image/png' }), {
      createCanvas: () => canvas,
    })

    expect(blob.type).toBe('image/jpeg')
    expect(sources).toHaveLength(1)
    expect(sources[0]).toMatch(/^data:image\/png;base64,/)
    expect(createObjectURL).not.toHaveBeenCalled()
    delete URL.createObjectURL
  })

  it('imagem que o aparelho não decodifica no plano B vira "unreadable"', async () => {
    vi.stubGlobal('createImageBitmap', undefined)
    vi.stubGlobal(
      'Image',
      class BrokenImage {
        set src(_value) {}
        decode() {
          return Promise.reject(new Error('não decodifica'))
        }
      },
    )

    await expect(prepareProfilePhoto(new File(['x'], 'foto.png', { type: 'image/png' }))).rejects.toMatchObject({
      code: 'unreadable',
    })
  })
})
