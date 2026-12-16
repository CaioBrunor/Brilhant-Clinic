// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, renderRoute, stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { TeamPage } from './TeamPage.jsx'

const LIST = 'GET /api/admin/staff'
const INVITE = 'POST /api/admin/staff'
const RESET = 'POST /api/admin/staff/s2/reset-access'
const DISABLE = 'POST /api/admin/staff/s2/disable'

const TOKEN = 'k'.repeat(43)
const LINK = `https://painel.clinica.test/primeiro-acesso#convite=${TOKEN}`
const EXPIRES = '2026-11-25T03:00:00.000Z'

beforeAll(stubDialog)
afterAll(unstubDialog)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  delete navigator.clipboard
  localStorage.clear()
  sessionStorage.clear()
})

// O jsdom não tem área de transferência: cada teste que copia põe a sua e a retira no fim.
function stubClipboard(writeText) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
}

const person = (overrides = {}) => ({
  id: 's2',
  name: 'Maria Souza',
  email: 'maria@clinica.test',
  role: 'RECEPTION',
  status: 'ACTIVE',
  firstAccessCompletedAt: '2026-11-20T15:00:00.000Z',
  lastLoginAt: '2026-11-24T12:30:00.000Z',
  failedLoginsSinceLastLogin: 0,
  codeLocked: false,
  ...overrides,
})
const owner = (overrides = {}) =>
  person({
    id: 's1',
    name: 'Brunna Emanuelly',
    email: 'brunna@clinica.test',
    role: 'OWNER',
    firstAccessCompletedAt: '2026-11-18T13:00:00.000Z',
    lastLoginAt: '2026-11-24T11:00:00.000Z',
    ...overrides,
  })

function renderPage(routes = {}, auth = {}) {
  const api = stubApi({ [LIST]: () => json({ data: { staff: [owner(), person()] } }), ...routes })
  renderRoute(<TeamPage />, { staff: OWNER, path: '/equipe', auth })

  return api
}

const cardOf = (name) => screen.getByRole('heading', { level: 3, name }).closest('li')
const bodyOf = (api, key, index = 0) => JSON.parse(api.callsTo(key)[index][1].body)

async function openInvite() {
  fireEvent.click((await screen.findAllByRole('button', { name: 'Convidar recepção' }))[0])

  return screen.findByRole('dialog', { name: 'Convidar recepção' })
}

function fillInvite(sheet, { name = 'Joana Lima', email = 'joana@clinica.test', code = '123456' } = {}) {
  fireEvent.change(within(sheet).getByLabelText('Nome'), { target: { value: name } })
  fireEvent.change(within(sheet).getByLabelText('E-mail'), { target: { value: email } })
  fireEvent.change(within(sheet).getByLabelText('Código do autenticador'), { target: { value: code } })
  fireEvent.click(within(sheet).getByRole('button', { name: 'Criar convite' }))
}

const invited = () => ({ staff: person({ id: 's3', name: 'Joana Lima', email: 'joana@clinica.test', status: 'PENDING_SETUP', firstAccessCompletedAt: null, lastLoginAt: null }), setupUrl: LINK, expiresAt: EXPIRES })

describe('foto e grade', () => {
  it('cada pessoa tem o avatar ao lado do nome: a foto, quando há, ou a inicial', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner({ photoVersion: 'v7' }), person()] } }) })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    const withPhoto = cardOf('Brunna Emanuelly')
    const image = withPhoto.querySelector('.avatar img')
    expect(image.getAttribute('src')).toBe('/api/admin/staff-photos/s1?v=v7')
    expect(image.getAttribute('alt')).toBe('')
    expect(withPhoto.querySelector('.avatar').className).toContain('avatar--md')

    const without = cardOf('Maria Souza')
    expect(without.querySelector('.avatar img')).toBeNull()
    expect(within(without).getByText('M')).toBeTruthy()
  })

  it('o avatar é decorativo: o nome acessível do cartão continua sendo o do título', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner({ photoVersion: 'v7' }), person()] } }) })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(within(cardOf('Brunna Emanuelly')).queryByRole('img')).toBeNull()
  })

  it('se a imagem de uma pessoa falha, fica a inicial dela', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner({ photoVersion: 'v7' }), person()] } }) })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    fireEvent.error(cardOf('Brunna Emanuelly').querySelector('.avatar img'))

    expect(cardOf('Brunna Emanuelly').querySelector('.avatar img')).toBeNull()
    expect(within(cardOf('Brunna Emanuelly')).getByText('B')).toBeTruthy()
  })

  it('a lista e os esqueletos usam a grade de cartões, com a mesma altura na linha', async () => {
    renderPage()
    expect(document.querySelector('.team-page__skeletons').className).toBe('team-page__skeletons card-grid card-grid--even')

    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(document.querySelector('.team-page__list').className).toBe('team-page__list card-grid card-grid--even')
  })
})

describe('lista', () => {
  it('mostra cada pessoa com perfil, estado e último acesso', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { level: 1, name: 'Equipe' })).toBeTruthy()
    const maria = await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(within(maria.closest('li')).getByText('maria@clinica.test')).toBeTruthy()
    expect(within(maria.closest('li')).getByText('Ativa')).toBeTruthy()
    expect(within(maria.closest('li')).getByText(/Recepção · Último acesso: 24\/11, 09:30/)).toBeTruthy()
    expect(within(cardOf('Brunna Emanuelly')).getByText(/Proprietária/)).toBeTruthy()
  })

  it('mostra quando o primeiro acesso foi concluído, com a orientação de conferir com a pessoa', async () => {
    renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(within(cardOf('Maria Souza')).getByText(/Primeiro acesso concluído em 20\/11\/2026 às 12:00\. Confirme com a pessoa que foi ela\./)).toBeTruthy()
    expect(within(cardOf('Brunna Emanuelly')).getByText(/Primeiro acesso concluído em 18\/11\/2026 às 10:00/)).toBeTruthy()
  })

  it('quem nunca entrou: "Nunca entrou", "Aguardando primeiro acesso" e nada de primeiro acesso concluído', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner(), person({ status: 'PENDING_SETUP', firstAccessCompletedAt: null, lastLoginAt: null })] } }) })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    const card = cardOf('Maria Souza')

    expect(within(card).getByText('Aguardando primeiro acesso')).toBeTruthy()
    expect(within(card).getByText(/Nunca entrou/)).toBeTruthy()
    expect(card.textContent).not.toMatch(/Primeiro acesso concluído/)
  })

  it('mostra as entradas recusadas e o bloqueio por códigos errados', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner(), person({ failedLoginsSinceLastLogin: 3, codeLocked: true })] } }) })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(within(cardOf('Maria Souza')).getByText('3 tentativas de entrada recusadas desde o último acesso.')).toBeTruthy()
    expect(within(cardOf('Maria Souza')).getByText('Bloqueada por códigos errados. Redefinir o acesso desbloqueia.')).toBeTruthy()
  })

  it('uma recusa no singular', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner(), person({ failedLoginsSinceLastLogin: 1 })] } }) })

    expect(await screen.findByText('1 tentativa de entrada recusada desde o último acesso.')).toBeTruthy()
  })

  it('a proprietária não tem ações; a recepção tem "Redefinir acesso" e "Desativar"', async () => {
    renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(within(cardOf('Brunna Emanuelly')).queryByRole('button')).toBeNull()
    expect(within(cardOf('Maria Souza')).getByRole('button', { name: 'Redefinir acesso: Maria Souza' })).toBeTruthy()
    expect(within(cardOf('Maria Souza')).getByRole('button', { name: 'Desativar: Maria Souza' })).toBeTruthy()
  })

  it('conta desativada: sem "Desativar", e a dica de que redefinir reativa', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner(), person({ status: 'DISABLED' })] } }) })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    const card = cardOf('Maria Souza')

    expect(within(card).getByText('Desativada')).toBeTruthy()
    expect(within(card).queryByRole('button', { name: /^Desativar/ })).toBeNull()
    expect(within(card).getByText('Redefinir o acesso também reativa a conta.')).toBeTruthy()
  })

  it('sem nenhuma recepção, mostra o vazio com "Convidar recepção"', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner()] } }) })

    expect(await screen.findByText('Nenhuma recepção cadastrada.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Convidar recepção' })).toHaveLength(2)
  })

  it('erro ao carregar: aviso e "Tentar novamente"', async () => {
    let attempt = 0
    renderPage({ [LIST]: () => (attempt++ === 0 ? apiError(500, 'INTERNAL_ERROR') : json({ data: { staff: [owner(), person()] } })) })

    expect(await screen.findByText('Não foi possível carregar a equipe.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })).toBeTruthy()
  })

  it('nenhuma chave de senha, segredo ou valor aparece, mesmo que a resposta traga', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner(), { ...person(), passwordHash: 'HASH123', totpSecret: 'SEGREDO', priceCents: 987654 }] } }) })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(document.body.textContent).not.toMatch(/HASH123|SEGREDO|987654|R\$/)
  })
})

describe('convidar', () => {
  it('pede nome, e-mail e o código; cria o convite e mostra o link uma vez, com o aviso e a validade', async () => {
    const api = renderPage({ [INVITE]: () => json({ data: invited() }, { status: 201 }) })

    const sheet = await openInvite()
    fillInvite(sheet)

    expect(await screen.findByText('Este link aparece só agora. Vale por 12 horas e só funciona uma vez. Envie por um canal privado.')).toBeTruthy()
    expect(bodyOf(api, INVITE)).toEqual({ name: 'Joana Lima', email: 'joana@clinica.test', reauthCode: '123456' })

    const dialog = screen.getByRole('dialog', { name: 'Link de primeiro acesso' })
    const field = within(dialog).getByLabelText('Link para enviar')

    expect(field.value).toBe(LINK)
    expect(field.readOnly).toBe(true)
    expect(within(dialog).getByText('Vale até 25/11, 00:00')).toBeTruthy()
    expect(within(dialog).getByText('Para Joana Lima.')).toBeTruthy()
    // A pessoa nova já entra na lista, aguardando o primeiro acesso.
    expect(within(cardOf('Joana Lima')).getByText('Aguardando primeiro acesso')).toBeTruthy()
  })

  it('o campo do link seleciona tudo ao receber o foco', async () => {
    renderPage({ [INVITE]: () => json({ data: invited() }, { status: 201 }) })
    fillInvite(await openInvite())

    const field = await screen.findByLabelText('Link para enviar')
    const select = vi.spyOn(field, 'select')

    fireEvent.focus(field)

    expect(select).toHaveBeenCalled()
  })

  it('"Copiar link" copia o link e o rótulo vira "Link copiado"', async () => {
    const writeText = vi.fn().mockResolvedValue()
    stubClipboard(writeText)
    renderPage({ [INVITE]: () => json({ data: invited() }, { status: 201 }) })
    fillInvite(await openInvite())

    fireEvent.click(await screen.findByRole('button', { name: 'Copiar link' }))

    expect(await screen.findByRole('button', { name: 'Link copiado' })).toBeTruthy()
    expect(writeText).toHaveBeenCalledWith(LINK)
    expect(screen.getByText('Link copiado.')).toBeTruthy()
  })

  it('sem permissão para copiar, manda copiar à mão', async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error('negado')))
    renderPage({ [INVITE]: () => json({ data: invited() }, { status: 201 }) })
    fillInvite(await openInvite())

    fireEvent.click(await screen.findByRole('button', { name: 'Copiar link' }))

    expect(await screen.findByText('Não foi possível copiar. Selecione o link e copie à mão.')).toBeTruthy()
  })

  it('fechar a folha descarta o link: ele não volta, e nada vai para o armazenamento nem para o endereço', async () => {
    renderPage({ [INVITE]: () => json({ data: invited() }, { status: 201 }) })
    fillInvite(await openInvite())
    const hashBefore = window.location.hash

    fireEvent.click(await screen.findByRole('button', { name: 'Fechar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.body.textContent).not.toContain(TOKEN)
    expect(JSON.stringify({ ...localStorage })).not.toContain(TOKEN)
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(TOKEN)
    expect(window.location.href).not.toContain(TOKEN)
    expect(window.location.hash).toBe(hashBefore)

    // Abrir de novo mostra o formulário vazio, nunca o link anterior.
    const sheet = await openInvite()
    expect(within(sheet).getByLabelText('Nome').value).toBe('')
    expect(document.body.textContent).not.toContain(TOKEN)
  })

  it('campos vazios: os erros aparecem nos campos e nada é enviado', async () => {
    const api = renderPage()
    const sheet = await openInvite()

    fireEvent.click(within(sheet).getByRole('button', { name: 'Criar convite' }))

    expect(await within(sheet).findByText('Informe o nome.')).toBeTruthy()
    expect(within(sheet).getByText('Informe o e-mail.')).toBeTruthy()
    expect(within(sheet).getByText('Informe o código.')).toBeTruthy()
    expect(api.callsTo(INVITE)).toHaveLength(0)
  })

  it('código recusado (401): o erro aparece no campo do código e a folha continua aberta', async () => {
    renderPage({ [INVITE]: () => apiError(401, 'REAUTH_FAILED') })
    const sheet = await openInvite()
    fillInvite(sheet)

    expect(await within(sheet).findByText('Código incorreto. Tente de novo.')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Convidar recepção' })).toBeTruthy()
  })

  it('e-mail já usado (409): o erro aparece no campo do e-mail', async () => {
    renderPage({ [INVITE]: () => apiError(409, 'EMAIL_IN_USE') })
    const sheet = await openInvite()
    fillInvite(sheet)

    expect(await within(sheet).findByText('Já existe uma conta com este e-mail.')).toBeTruthy()
    expect(within(sheet).getByLabelText('E-mail').getAttribute('aria-invalid')).toBe('true')
  })

  it('erro do servidor (422) em um campo: aparece no campo certo, inclusive o do código (`reauthCode`)', async () => {
    const response = () =>
      new Response(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'name', message: 'Valor longo demais.' }, { field: 'reauthCode', message: 'Valor curto demais.' }] } }), { status: 422, headers: { 'Content-Type': 'application/json' } })
    renderPage({ [INVITE]: response })
    const sheet = await openInvite()
    fillInvite(sheet)

    expect(await within(sheet).findByText('Valor longo demais.')).toBeTruthy()
    expect(within(sheet).getByText('Valor curto demais.')).toBeTruthy()
    expect(within(sheet).getByLabelText('Código do autenticador').getAttribute('aria-invalid')).toBe('true')
  })

  it('muitas tentativas (429): diz quanto esperar', async () => {
    renderPage({ [INVITE]: () => apiError(429, 'TOO_MANY_ATTEMPTS', 'x', { 'Retry-After': '840' }) })
    const sheet = await openInvite()
    fillInvite(sheet)

    expect(await within(sheet).findByText('Muitas tentativas. Tente de novo em 14 minutos.')).toBeTruthy()
  })

  it('um link que não é de primeiro acesso é recusado, nunca mostrado', async () => {
    renderPage({ [INVITE]: () => json({ data: { ...invited(), setupUrl: 'https://outro.site/agenda' } }, { status: 201 }) })
    const sheet = await openInvite()
    fillInvite(sheet)

    expect(await within(sheet).findByRole('alert')).toBeTruthy()
    expect(document.body.textContent).not.toContain('outro.site')
  })
})

describe('redefinir acesso', () => {
  it('pede o código, mostra o link novo e a conta passa a aguardar o primeiro acesso', async () => {
    const api = renderPage({
      [RESET]: () => json({ data: { staff: person({ status: 'PENDING_SETUP', firstAccessCompletedAt: null, lastLoginAt: null }), setupUrl: LINK, expiresAt: EXPIRES } }),
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Redefinir acesso: Maria Souza' }))
    const dialog = await screen.findByRole('dialog', { name: 'Redefinir o acesso de Maria Souza?' })

    expect(api.callsTo(RESET)).toHaveLength(0)

    fireEvent.change(within(dialog).getByLabelText('Código do autenticador'), { target: { value: '654321' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Redefinir acesso' }))

    const sheet = await screen.findByRole('dialog', { name: 'Novo link de primeiro acesso' })

    expect(bodyOf(api, RESET)).toEqual({ reauthCode: '654321' })
    expect(within(sheet).getByLabelText('Link para enviar').value).toBe(LINK)
    expect(within(sheet).getByText('Para Maria Souza.')).toBeTruthy()
    expect(within(cardOf('Maria Souza')).getByText('Aguardando primeiro acesso')).toBeTruthy()
  })

  it('o campo do código avisa que, se a pessoa acabou de entrar, deve aguardar o próximo código', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Redefinir acesso: Maria Souza' }))
    const dialog = await screen.findByRole('dialog', { name: 'Redefinir o acesso de Maria Souza?' })

    expect(within(dialog).getByText('Digite o código atual do seu app autenticador. Se acabou de entrar, aguarde o próximo código.')).toBeTruthy()
  })

  it('código recusado: o erro aparece no campo e o diálogo continua aberto', async () => {
    renderPage({ [RESET]: () => apiError(401, 'REAUTH_FAILED') })

    fireEvent.click(await screen.findByRole('button', { name: 'Redefinir acesso: Maria Souza' }))
    const dialog = await screen.findByRole('dialog', { name: 'Redefinir o acesso de Maria Souza?' })
    fireEvent.change(within(dialog).getByLabelText('Código do autenticador'), { target: { value: '000000' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Redefinir acesso' }))

    expect(await within(dialog).findByText('Código incorreto. Tente de novo.')).toBeTruthy()
  })

  it('código com menos de 6 dígitos: o erro aparece e nada é enviado', async () => {
    const api = renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Redefinir acesso: Maria Souza' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Código do autenticador'), { target: { value: '123' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Redefinir acesso' }))

    expect(await within(dialog).findByText('O código tem 6 dígitos.')).toBeTruthy()
    expect(api.callsTo(RESET)).toHaveLength(0)
  })

  it('conta que já não existe (404): avisa e recarrega a lista', async () => {
    const api = renderPage({ [RESET]: () => apiError(404, 'NOT_FOUND') })

    fireEvent.click(await screen.findByRole('button', { name: 'Redefinir acesso: Maria Souza' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Código do autenticador'), { target: { value: '123456' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Redefinir acesso' }))

    expect(await screen.findByText('Esta conta não existe mais. A lista foi atualizada.')).toBeTruthy()
    await waitFor(() => expect(api.callsTo(LIST)).toHaveLength(2))
  })
})

describe('recarregar a lista', () => {
  it('depois do 404, a lista segue na tela (aria-busy) até a resposta chegar, sem esqueleto', async () => {
    let calls = 0
    let release
    renderPage({
      [LIST]: () => {
        calls += 1
        return calls === 1
          ? json({ data: { staff: [owner(), person()] } })
          : new Promise((resolve) => (release = () => resolve(json({ data: { staff: [owner()] } }))))
      },
      [RESET]: () => apiError(404, 'NOT_FOUND'),
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Redefinir acesso: Maria Souza' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Código do autenticador'), { target: { value: '123456' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Redefinir acesso' }))

    await waitFor(() => expect(calls).toBe(2))
    expect(screen.getByRole('list').getAttribute('aria-busy')).toBe('true')
    expect(screen.getByRole('heading', { level: 3, name: 'Maria Souza' })).toBeTruthy()
    expect(document.querySelectorAll('.skeleton')).toHaveLength(0)

    await act(async () => release())

    await waitFor(() => expect(screen.getByRole('list').getAttribute('aria-busy')).toBeNull())
    expect(screen.queryByRole('heading', { level: 3, name: 'Maria Souza' })).toBeNull()
  })
})

describe('desativar', () => {
  it('403 (a própria conta ou a proprietária): a mensagem é de falta de acesso, e o diálogo continua aberto', async () => {
    renderPage({ [DISABLE]: () => apiError(403, 'FORBIDDEN') })

    fireEvent.click(await screen.findByRole('button', { name: 'Desativar: Maria Souza' }))
    const dialog = await screen.findByRole('dialog', { name: 'Desativar Maria Souza?' })
    fireEvent.change(within(dialog).getByLabelText('Código do autenticador'), { target: { value: '123456' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Desativar' }))

    expect(await within(dialog).findByText('Você não tem acesso a esta ação.')).toBeTruthy()
  })

  it('é ação difícil: o botão seguro é o principal, o fundo não fecha, e o código é pedido', async () => {
    const api = renderPage({ [DISABLE]: () => json({ data: { staff: person({ status: 'DISABLED' }) } }) })

    fireEvent.click(await screen.findByRole('button', { name: 'Desativar: Maria Souza' }))
    const dialog = await screen.findByRole('dialog', { name: 'Desativar Maria Souza?' })

    expect(within(dialog).getByRole('button', { name: 'Voltar' }).className).toContain('button--primary')
    expect(within(dialog).getByRole('button', { name: 'Desativar' }).className).toContain('button--alert')

    fireEvent.click(dialog)
    expect(screen.getByRole('dialog', { name: 'Desativar Maria Souza?' })).toBeTruthy()

    fireEvent.change(within(dialog).getByLabelText('Código do autenticador'), { target: { value: '123456' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Desativar' }))

    expect(await screen.findByText('Conta desativada: Maria Souza.')).toBeTruthy()
    expect(bodyOf(api, DISABLE)).toEqual({ reauthCode: '123456' })
    expect(within(cardOf('Maria Souza')).getByText('Desativada')).toBeTruthy()
    expect(within(cardOf('Maria Souza')).queryByRole('button', { name: /^Desativar/ })).toBeNull()
  })

  it('"Voltar" fecha sem chamar a API', async () => {
    const api = renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Desativar: Maria Souza' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Voltar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.callsTo(DISABLE)).toHaveLength(0)
  })
})

describe('sem as condições para agir', () => {
  it('entrou com código de recuperação: avisa e desabilita convidar, redefinir e desativar', async () => {
    renderPage({}, { signedInWithRecoveryCode: true })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(screen.getByText(/Você entrou com um código de recuperação/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Convidar recepção' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Redefinir acesso: Maria Souza' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Desativar: Maria Souza' }).disabled).toBe(true)
  })

  it('sem conexão, as ações ficam desabilitadas', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(screen.getByRole('button', { name: 'Convidar recepção' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Redefinir acesso: Maria Souza' }).disabled).toBe(true)
  })

  it('a própria conta nunca tem ações, mesmo que não seja a proprietária da lista', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [person({ id: 's1', name: 'Eu mesma', role: 'RECEPTION' })] } }) })
    await screen.findByRole('heading', { level: 3, name: 'Eu mesma' })

    expect(within(cardOf('Eu mesma')).queryByRole('button')).toBeNull()
  })
})
