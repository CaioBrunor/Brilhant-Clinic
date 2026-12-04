// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { StaffAuthProvider } from '../../contexts/StaffAuthContext.jsx'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, sessionFor, stubApi } from '../../test/api.js'
import { PhotoError, prepareProfilePhoto } from '../../utils/profilePhoto.js'
import { ProfilePhotoForm } from './ProfilePhotoForm.jsx'

vi.mock('../../utils/profilePhoto.js', async (importOriginal) => ({
  ...(await importOriginal()),
  prepareProfilePhoto: vi.fn(),
}))

const ME = 'GET /api/admin/auth/me'
const PHOTO = 'PUT /api/admin/auth/photo'
const REMOVE = 'DELETE /api/admin/auth/photo'

const CROPPED = new Blob(['256x256'], { type: 'image/jpeg' })
const FILE = new File(['original'], 'foto.png', { type: 'image/png' })

beforeAll(stubDialog)
afterAll(unstubDialog)

beforeEach(() => {
  vi.mocked(prepareProfilePhoto).mockResolvedValue(CROPPED)
  // A CSP de produção não aceita `blob:` em `img-src`: a prévia é `data:`, e nada cria endereço de blob.
  URL.createObjectURL = vi.fn(() => 'blob:nao-pode-usar')
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.mocked(prepareProfilePhoto).mockReset()
  delete URL.createObjectURL
  delete URL.revokeObjectURL
})

function Gate({ children }) {
  const { status } = useStaffAuth()

  return status === 'authenticated' ? children : null
}

/** Renderiza o cartão dentro da sessão de verdade: salvar ou remover atualiza o avatar como no painel. */
async function renderForm({ photoVersion = null, routes = {} } = {}) {
  const api = stubApi({
    [ME]: () => json({ data: sessionFor({ ...OWNER, photoVersion }) }),
    ...routes,
  })
  render(
    <StaffAuthProvider>
      <Gate>
        <ProfilePhotoForm />
      </Gate>
    </StaffAuthProvider>,
  )
  await screen.findByRole('region', { name: 'Foto de perfil' })

  return api
}

const fileInput = () => document.querySelector('input[type="file"]')
const choose = (file = FILE) => fireEvent.change(fileInput(), { target: { files: [file] } })
const button = (name) => screen.getByRole('button', { name })
const queryButton = (name) => screen.queryByRole('button', { name })

async function chooseAndPreview() {
  choose()
  await screen.findByText('Prévia. A foto ainda não foi salva.')
}

describe('Foto de perfil: sem foto', () => {
  it('diz que não há foto, mostra a inicial e só oferece escolher', async () => {
    await renderForm()

    const card = screen.getByRole('region', { name: 'Foto de perfil' })
    expect(within(card).getByText('Sem foto. O avatar mostra a inicial do seu nome.')).toBeTruthy()
    expect(within(card).getByText('B')).toBeTruthy()
    expect(card.querySelector('img')).toBeNull()
    expect(button('Escolher foto')).toBeTruthy()
    expect(queryButton('Remover foto')).toBeNull()
    expect(queryButton('Trocar foto')).toBeNull()
  })

  it('o seletor de arquivo é um input escondido; o que se toca é um botão de verdade, ligado à ajuda', async () => {
    await renderForm()
    const input = fileInput()

    expect(input.hidden).toBe(true)
    expect(input.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp')
    expect(input.multiple).toBe(false)
    expect(input.hasAttribute('capture')).toBe(false)
    // O input escondido não duplica o botão para o leitor de tela.
    expect(screen.queryByLabelText('Escolher foto', { selector: 'input' })).toBeNull()

    const help = screen.getByText(/JPEG, PNG ou WebP\. Usamos o centro da imagem/)
    expect(button('Escolher foto').getAttribute('aria-describedby')).toBe(help.id)
  })

  it('clicar no botão abre o seletor de arquivo', async () => {
    await renderForm()
    const open = vi.spyOn(fileInput(), 'click')

    fireEvent.click(button('Escolher foto'))

    expect(open).toHaveBeenCalledTimes(1)
  })
})

describe('Foto de perfil: com foto', () => {
  it('mostra a foto atual com texto alternativo e oferece trocar e remover', async () => {
    await renderForm({ photoVersion: 'v1' })

    const card = screen.getByRole('region', { name: 'Foto de perfil' })
    const photo = within(card).getByRole('img', { name: 'Sua foto de perfil' })
    expect(photo.getAttribute('src')).toBe('/api/admin/staff-photos/s1?v=v1')
    expect(within(card).getByText('Foto atual')).toBeTruthy()
    expect(button('Trocar foto')).toBeTruthy()
    expect(button('Remover foto')).toBeTruthy()
    expect(queryButton('Escolher foto')).toBeNull()
  })

  it('se a imagem não carrega, a inicial fica e a tela continua usável', async () => {
    await renderForm({ photoVersion: 'v1' })

    fireEvent.error(screen.getByRole('img', { name: 'Sua foto de perfil' }))

    expect(screen.getByText('B')).toBeTruthy()
    expect(button('Trocar foto')).toBeTruthy()
  })
})

describe('Foto de perfil: escolher e ver a prévia', () => {
  it('prepara o arquivo, mostra a prévia redonda e leva o foco para "Salvar foto"', async () => {
    await renderForm()

    choose()
    await screen.findByText('Prévia. A foto ainda não foi salva.')

    expect(prepareProfilePhoto).toHaveBeenCalledWith(FILE)
    const preview = screen.getByRole('img', { name: 'Prévia da foto escolhida, recortada em círculo' })
    expect(preview.getAttribute('src')).toMatch(/^data:image\/jpeg;base64,/)
    expect(preview.closest('.avatar').className).toContain('profile-photo__avatar--preview')
    expect(button('Salvar foto')).toBeTruthy()
    expect(button('Cancelar')).toBeTruthy()
    expect(queryButton('Escolher foto')).toBeNull()
    expect(document.activeElement).toBe(button('Salvar foto'))
  })

  it('limpa o input, para escolher o mesmo arquivo de novo disparar a troca', async () => {
    await renderForm()
    const input = fileInput()
    Object.defineProperty(input, 'value', { configurable: true, writable: true, value: 'C:\\foto.png' })

    choose()
    await screen.findByText('Prévia. A foto ainda não foi salva.')

    expect(input.value).toBe('')
  })

  it('"Cancelar" descarta a prévia, libera a memória e devolve o foco ao botão de escolher', async () => {
    await renderForm()
    await chooseAndPreview()

    fireEvent.click(button('Cancelar'))

    expect(screen.getByText('Sem foto. O avatar mostra a inicial do seu nome.')).toBeTruthy()
    expect(document.querySelector('img')).toBeNull()
    expect(document.activeElement).toBe(button('Escolher foto'))
  })

  it('nada é enviado até a pessoa clicar em "Salvar foto"', async () => {
    const api = await renderForm()
    await chooseAndPreview()

    expect(api.callsTo(PHOTO)).toHaveLength(0)
  })

  it.each([
    ['notImage', 'Esse arquivo não é uma imagem aceita. Escolha uma foto JPEG, PNG ou WebP.'],
    ['tooLarge', 'A imagem é grande demais. Escolha uma foto com até 20 MB.'],
    ['unreadable', 'Este aparelho não consegue abrir essa imagem. Escolha outra foto, de preferência em JPEG.'],
    ['tooSmall', 'A imagem é pequena demais. Escolha uma foto com pelo menos 128 pixels de largura e de altura.'],
  ])('arquivo recusado (%s): aviso lido na hora, sem prévia, foco no botão de escolher', async (code, message) => {
    vi.mocked(prepareProfilePhoto).mockRejectedValue(new PhotoError(code))
    await renderForm()
    button('Escolher foto').focus()

    choose()

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain(message)
    expect(screen.getByText('Sem foto. O avatar mostra a inicial do seu nome.')).toBeTruthy()
    expect(queryButton('Salvar foto')).toBeNull()
    expect(document.activeElement).toBe(button('Escolher foto'))
  })

  it('uma falha que não é de arquivo conhecido também vira "este aparelho não abre"', async () => {
    vi.mocked(prepareProfilePhoto).mockRejectedValue(new Error('canvas quebrou'))
    await renderForm()

    choose()

    expect((await screen.findByRole('alert')).textContent).toContain('Este aparelho não consegue abrir essa imagem.')
  })

  it('o aviso some quando uma nova ação começa', async () => {
    vi.mocked(prepareProfilePhoto).mockRejectedValueOnce(new PhotoError('notImage'))
    await renderForm()
    choose()
    await screen.findByRole('alert')

    choose()

    await screen.findByText('Prévia. A foto ainda não foi salva.')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('o aviso se fecha pelo "Fechar"', async () => {
    vi.mocked(prepareProfilePhoto).mockRejectedValue(new PhotoError('notImage'))
    await renderForm()
    choose()

    fireEvent.click(await within(await screen.findByRole('alert')).findByRole('button', { name: 'Fechar' }))

    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('Foto de perfil: salvar', () => {
  it('envia os bytes recortados, troca o avatar na hora, anuncia "Foto salva." e foca "Trocar foto"', async () => {
    const api = await renderForm({ routes: { [PHOTO]: () => json({ data: { photoVersion: 'v2' } }) } })
    await chooseAndPreview()

    fireEvent.click(button('Salvar foto'))

    expect(await screen.findByText('Foto salva.')).toBeTruthy()
    expect(api.callsTo(PHOTO)[0][1].body).toBe(CROPPED)
    expect(screen.getByText('Foto atual')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Sua foto de perfil' }).getAttribute('src')).toBe(
      '/api/admin/staff-photos/s1?v=v2',
    )
    expect(screen.getByText('Foto salva.').closest('[role="status"]')).toBeTruthy()
    expect(button('Remover foto')).toBeTruthy()
    expect(document.activeElement).toBe(button('Trocar foto'))
  })

  it('enquanto salva: botão ocupado, "Cancelar" desabilitado e o cartão ocupado', async () => {
    let finish
    await renderForm({
      routes: { [PHOTO]: () => new Promise((resolve) => (finish = () => resolve(json({ data: { photoVersion: 'v2' } })))) },
    })
    await chooseAndPreview()

    fireEvent.click(button('Salvar foto'))

    const busy = await screen.findByRole('button', { name: 'Salvando…' })
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect(busy.disabled).toBe(true)
    expect(button('Cancelar').disabled).toBe(true)
    expect(screen.getByRole('region', { name: 'Foto de perfil' }).querySelector('[aria-busy="true"]')).toBeTruthy()

    await act(async () => finish())
    await screen.findByText('Foto salva.')
  })

  it.each([
    ['413 PAYLOAD_TOO_LARGE', () => apiError(413, 'PAYLOAD_TOO_LARGE'), 'O servidor não aceitou essa foto. Escolha outra imagem.'],
    ['415 UNSUPPORTED_MEDIA_TYPE', () => apiError(415, 'UNSUPPORTED_MEDIA_TYPE'), 'O servidor não aceitou essa foto. Escolha outra imagem.'],
    ['422 INVALID_IMAGE', () => apiError(422, 'INVALID_IMAGE'), 'O servidor não aceitou essa foto. Escolha outra imagem.'],
    ['403 sem permissão', () => apiError(403, 'FORBIDDEN'), 'Você não tem permissão para mudar a foto.'],
    ['servidor fora do ar (503)', () => new Response('', { status: 503 }), 'Não foi possível salvar a foto. Confira a conexão e tente de novo.'],
    ['429 limite de uso', () => apiError(429, 'TOO_MANY_ATTEMPTS', 'Muitas.', { 'Retry-After': '120' }), 'Muitas tentativas. Tente de novo em 2 minutos.'],
  ])('erro %s: aviso lido na hora, a prévia continua e "Salvar foto" volta a ficar ativo com o foco', async (_label, reply, message) => {
    await renderForm({ routes: { [PHOTO]: reply } })
    await chooseAndPreview()

    fireEvent.click(button('Salvar foto'))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain(message)
    expect(screen.getByText('Prévia. A foto ainda não foi salva.')).toBeTruthy()
    await waitFor(() => expect(button('Salvar foto').disabled).toBe(false))
    expect(document.activeElement).toBe(button('Salvar foto'))
  })

  it('erro de rede: diz para conferir a conexão e permite tentar de novo', async () => {
    let attempt = 0
    await renderForm({
      routes: {
        [PHOTO]: () => {
          attempt += 1
          if (attempt === 1) {
            throw new TypeError('Failed to fetch')
          }
          return json({ data: { photoVersion: 'v2' } })
        },
      },
    })
    await chooseAndPreview()

    fireEvent.click(button('Salvar foto'))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível salvar a foto. Confira a conexão')

    await waitFor(() => expect(button('Salvar foto').disabled).toBe(false))
    fireEvent.click(button('Salvar foto'))

    expect(await screen.findByText('Foto salva.')).toBeTruthy()
  })

  it('uma resposta fora do contrato (sem a versão) não vira foto salva', async () => {
    await renderForm({ routes: { [PHOTO]: () => json({ data: {} }) } })
    await chooseAndPreview()

    fireEvent.click(button('Salvar foto'))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.queryByText('Foto salva.')).toBeNull()
    expect(screen.getByText('Prévia. A foto ainda não foi salva.')).toBeTruthy()
  })
})

describe('Foto de perfil: remover', () => {
  const photoRoutes = (overrides = {}) => ({ [REMOVE]: () => json({ data: { photoVersion: null } }), ...overrides })

  it('pede confirmação num diálogo, com o foco em "Manter foto"', async () => {
    await renderForm({ photoVersion: 'v1', routes: photoRoutes() })

    fireEvent.click(button('Remover foto'))

    const dialog = await screen.findByRole('dialog', { name: 'Remover a foto de perfil?' })
    expect(within(dialog).getByText(/O avatar volta a mostrar a inicial do seu nome/)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Manter foto' })))
  })

  it('"Manter foto" fecha sem chamar o servidor', async () => {
    const api = await renderForm({ photoVersion: 'v1', routes: photoRoutes() })
    fireEvent.click(button('Remover foto'))
    const dialog = await screen.findByRole('dialog', { name: 'Remover a foto de perfil?' })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Manter foto' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.callsTo(REMOVE)).toHaveLength(0)
    expect(screen.getByText('Foto atual')).toBeTruthy()
  })

  it('confirmar remove, volta a inicial, anuncia "Foto removida." e foca "Escolher foto"', async () => {
    const api = await renderForm({ photoVersion: 'v1', routes: photoRoutes() })
    fireEvent.click(button('Remover foto'))
    const dialog = await screen.findByRole('dialog', { name: 'Remover a foto de perfil?' })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remover foto' }))

    expect(await screen.findByText('Foto removida.')).toBeTruthy()
    expect(api.callsTo(REMOVE)).toHaveLength(1)
    expect(screen.getByText('Foto removida.').closest('[role="status"]')).toBeTruthy()
    expect(screen.getByText('Sem foto. O avatar mostra a inicial do seu nome.')).toBeTruthy()
    expect(screen.queryByRole('img', { name: 'Sua foto de perfil' })).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(button('Escolher foto'))
  })

  it('se o servidor falha, o diálogo continua aberto com o motivo', async () => {
    await renderForm({ photoVersion: 'v1', routes: photoRoutes({ [REMOVE]: () => apiError(500, 'INTERNAL_ERROR') }) })
    fireEvent.click(button('Remover foto'))
    const dialog = await screen.findByRole('dialog', { name: 'Remover a foto de perfil?' })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remover foto' }))

    expect(await within(dialog).findByText('Não foi possível remover a foto. Tente de novo.')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('Foto atual')).toBeTruthy()
  })
})

describe('Foto de perfil: sem conexão', () => {
  it('desabilita os botões e escreve o motivo; o aviso não depende só de cor ou de opacidade', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    await renderForm({ photoVersion: 'v1' })

    expect(screen.getByText('Sem conexão. Volte a ficar online para mudar a foto.')).toBeTruthy()
    expect(button('Trocar foto').disabled).toBe(true)
    expect(button('Remover foto').disabled).toBe(true)
  })

  it('com a prévia aberta e sem conexão, "Salvar foto" fica desabilitado e "Cancelar" continua livre', async () => {
    await renderForm()
    await chooseAndPreview()

    const offline = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    act(() => window.dispatchEvent(new Event('offline')))

    await waitFor(() => expect(button('Salvar foto').disabled).toBe(true))
    expect(button('Cancelar').disabled).toBe(false)
    expect(screen.getByText('Sem conexão. Volte a ficar online para mudar a foto.')).toBeTruthy()
    offline.mockRestore()
  })

  it('sem conexão, nada é enviado nem ao clicar à força', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    const api = await renderForm()

    fireEvent.click(button('Escolher foto'))

    expect(api.fetchMock.mock.calls.filter(([url]) => String(url).includes('photo'))).toHaveLength(0)
    expect(button('Escolher foto').disabled).toBe(true)
  })
})

describe('Foto de perfil: CSP (img-src sem blob:)', () => {
  const imageSources = () => [...document.querySelectorAll('img')].map((image) => image.getAttribute('src'))

  it('nenhuma imagem do cartão usa endereço blob:, nem na prévia nem depois de salvar', async () => {
    await renderForm({ routes: { [PHOTO]: () => json({ data: { photoVersion: 'v2' } }) } })
    await chooseAndPreview()

    expect(imageSources().length).toBeGreaterThan(0)
    expect(imageSources().every((source) => !source.startsWith('blob:'))).toBe(true)
    expect(URL.createObjectURL).not.toHaveBeenCalled()

    fireEvent.click(button('Salvar foto'))
    await screen.findByText('Foto salva.')

    expect(imageSources().every((source) => source.startsWith('/api/admin/staff-photos/'))).toBe(true)
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })

  it('se a leitura da prévia falha, avisa que o aparelho não abre a imagem', async () => {
    await renderForm()
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function fail() {
      this.onerror?.()
    })

    choose()

    expect((await screen.findByRole('alert')).textContent).toContain('Este aparelho não consegue abrir essa imagem.')
    expect(screen.queryByRole('button', { name: 'Salvar foto' })).toBeNull()
  })
})
