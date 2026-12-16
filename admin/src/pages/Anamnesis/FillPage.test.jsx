// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { appointment, renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { FILL, record, summary, template } from '../../test/anamnesis.js'
import { FillPage } from './FillPage.jsx'

const APPOINTMENT = 'GET /api/admin/appointments/a1'
const TEMPLATES = 'GET /api/admin/anamnesis/templates'
const TEMPLATE = 'GET /api/admin/anamnesis/templates/t1'
const CREATE = 'POST /api/admin/anamnesis/records'
const ME = 'GET /api/admin/auth/me'

beforeAll(stubDialog)
afterAll(unstubDialog)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderFill({ routes = {}, entry = '/anamneses/ficha/nova?consulta=a1' } = {}) {
  stubViewport({ desktop: true })
  const api = stubApi({
    [APPOINTMENT]: () => json({ data: { appointment: appointment({ id: 'a1', status: 'CONFIRMED' }) } }),
    [TEMPLATES]: () => json({ data: { templates: [summary(template())] } }),
    [TEMPLATE]: () => json({ data: { template: template() } }),
    [ME]: () => json({ data: { staff: OWNER, permissions: FILL } }),
    ...routes,
  })
  const router = renderRoute(<FillPage />, {
    staff: OWNER,
    path: '/anamneses/ficha/nova',
    entry,
    auth: { permissions: FILL },
    extra: [{ path: '/anamneses/ficha/:id', element: <p>ficha</p> }, { path: '/agenda', element: <p>agenda</p> }],
  })

  return { api, router }
}

async function start() {
  fireEvent.click(await screen.findByRole('radio', { name: /Odontologia/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Começar' }))
  await screen.findByRole('heading', { level: 1, name: 'Odontologia' })
}

describe('Preencher a ficha: escolher o modelo', () => {
  it('mostra o paciente, a consulta e os modelos em uso, com o chip Provisório; sem escolha, erro', async () => {
    renderFill()

    expect(await screen.findByRole('heading', { level: 1, name: 'Anamnese' })).toBeTruthy()
    expect(screen.getByText('Maria Silva · Design de sorriso, 24/11 às 18:00')).toBeTruthy()
    expect(within(screen.getByRole('group', { name: 'Modelo da anamnese' })).getByText('Provisório')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Começar' }))

    expect(await screen.findByText('Escolha um modelo.')).toBeTruthy()
  })

  it('só aparecem os modelos em uso; sem nenhum, explica', async () => {
    renderFill({ routes: { [TEMPLATES]: () => json({ data: { templates: [summary(template({ active: false }))] } }) } })

    expect(await screen.findByText('Nenhum modelo disponível. A proprietária precisa deixar um modelo em uso.')).toBeTruthy()
  })

  it('"Imprimir em branco" leva à folha do modelo escolhido', async () => {
    renderFill()
    fireEvent.click(await screen.findByRole('radio', { name: /Odontologia/ }))

    expect(screen.getByRole('link', { name: 'Imprimir em branco' }).getAttribute('href')).toBe('/anamneses/modelos/t1/imprimir')
  })

  it('sem o parâmetro da consulta, avisa', async () => {
    renderFill({ entry: '/anamneses/ficha/nova' })

    expect(await screen.findByText('Não foi possível carregar a consulta.')).toBeTruthy()
  })

  it('503 ANAMNESIS_UNAVAILABLE ao carregar: diz que a anamnese está indisponível', async () => {
    renderFill({ routes: { [TEMPLATES]: () => apiError(503, 'ANAMNESIS_UNAVAILABLE') } })

    expect(await screen.findByText('A anamnese está indisponível no momento. Tente de novo mais tarde.')).toBeTruthy()
  })
})

describe('Preencher a ficha: responder', () => {
  it('mostra o título do modelo, a frase de privacidade, o aviso das obrigatórias e o "(opcional)" nas não obrigatórias', async () => {
    renderFill()
    await start()

    expect(screen.getByText('Estas respostas são informações de saúde. Ficam guardadas com acesso restrito e são usadas só para o atendimento.')).toBeTruthy()
    expect(screen.getByText('As perguntas sem "(opcional)" precisam de resposta.')).toBeTruthy()
    expect(screen.getByRole('group', { name: /^1\. Está em tratamento médico/ })).toBeTruthy()
    expect(screen.getByText('Obrigatórias respondidas: 0 de 2')).toBeTruthy()
  })

  it('todos os campos de resposta desligam o corretor e o preenchimento automático', async () => {
    renderFill()
    await start()
    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Outra' }))

    const fields = document.querySelectorAll('.anamnesis-form input:not([type="radio"]):not([type="checkbox"]), .anamnesis-form textarea')

    expect(fields).toHaveLength(2)
    for (const field of fields) {
      expect(field.getAttribute('autocomplete')).toBe('off')
      expect(field.getAttribute('spellcheck')).toBe('false')
    }
  })

  it('"Sim" abre o campo do detalhe, com o rótulo da pergunta', async () => {
    renderFill()
    await start()
    expect(screen.queryByLabelText('Qual tratamento?')).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }))

    expect(screen.getByLabelText('Qual tratamento?')).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Não' }))
    expect(screen.queryByLabelText('Qual tratamento?')).toBeNull()
  })

  it('a pergunta condicional aparece logo abaixo ao marcar "Outra", é anunciada e o foco fica na caixa', async () => {
    renderFill()
    await start()
    expect(screen.queryByLabelText(/Se marcou "Outra"/)).toBeNull()

    const other = screen.getByRole('checkbox', { name: 'Outra' })
    other.focus()
    fireEvent.click(other)

    expect(await screen.findByLabelText(/Se marcou "Outra"/)).toBeTruthy()
    await waitFor(() =>
      expect(screen.getAllByRole('status').some((node) => node.textContent === 'Nova pergunta abaixo: Se marcou "Outra", qual condição?')).toBe(true),
    )
    expect(document.activeElement).toBe(other)

    fireEvent.click(other)
    await waitFor(() => expect(screen.queryByLabelText(/Se marcou "Outra"/)).toBeNull())
  })

  it('opção exclusiva ("Nenhuma") desmarca as outras e avisa', async () => {
    renderFill()
    await start()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Diabetes' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Nenhuma' }))

    expect(screen.getByRole('checkbox', { name: 'Diabetes' }).checked).toBe(false)
    expect(screen.getByRole('checkbox', { name: 'Nenhuma' }).checked).toBe(true)
    expect(screen.getAllByRole('status').some((node) => node.textContent === 'As outras opções foram desmarcadas.')).toBe(true)
  })

  it('salvar com obrigatórias em branco: avisa quantas faltam, leva o foco à primeira e não envia', async () => {
    const { api } = renderFill()
    await start()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar anamnese' }))

    expect(await screen.findByText('Responda as perguntas obrigatórias: faltam 2.')).toBeTruthy()
    expect(screen.getAllByText('Responda esta pergunta.')).toHaveLength(2)
    await waitFor(() => expect(document.activeElement).toBe(screen.getAllByRole('radio', { name: 'Sim' })[0]))
    expect(api.callsTo(CREATE)).toHaveLength(0)

    // Segunda tentativa: o foco volta à primeira que ainda falta.
    screen.getByRole('radio', { name: 'Não' }).focus()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar anamnese' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getAllByRole('radio', { name: 'Sim' })[0]))
  })

  it('envia o corpo do contrato: modelo e versão, respostas por posição e a condicional escondida como null', async () => {
    const { api, router } = renderFill({ routes: { [CREATE]: () => json({ data: { record: record({ id: 'r9' }) } }, { status: 201 }) } })
    await start()
    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }))
    fireEvent.change(screen.getByLabelText('Qual tratamento?'), { target: { value: '  Dipirona  ' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Outra' }))
    fireEvent.change(screen.getByLabelText(/Se marcou "Outra"/), { target: { value: 'Asma' } })
    // Desmarca "Outra": o texto digitado fica só na memória e não é enviado.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Outra' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Diabetes' }))

    fireEvent.click(screen.getByRole('button', { name: 'Salvar anamnese' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses/ficha/r9'))
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).toEqual({
      appointmentId: 'a1',
      templateId: 't1',
      templateVersion: 1,
      answers: [{ value: true, detail: 'Dipirona' }, [0], null],
    })
    expect(router.state.location.state).toEqual({ notice: 'saved' })
  })

  it('409 ANAMNESIS_EXISTS: abre a ficha que já existe', async () => {
    const { router } = renderFill({
      routes: {
        [CREATE]: () => apiError(409, 'ANAMNESIS_EXISTS'),
        'GET /api/admin/anamnesis/appointments/a1/records': () =>
          json({ data: { records: [{ id: 'r5', appointmentId: 'a1', templateId: 't1', templateTitle: 'Odontologia', version: 1 }], previous: [] } }),
      },
    })
    await start()
    fireEvent.click(screen.getByRole('radio', { name: 'Não' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Nenhuma' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar anamnese' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses/ficha/r5'))
  })

  it('409 ANAMNESIS_TEMPLATE_CHANGED: avisa no topo e as respostas continuam na tela', async () => {
    renderFill({ routes: { [CREATE]: () => apiError(409, 'ANAMNESIS_TEMPLATE_CHANGED') } })
    await start()
    fireEvent.click(screen.getByRole('radio', { name: 'Não' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Nenhuma' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar anamnese' }))

    expect(await screen.findByText('Este modelo foi atualizado por outra pessoa. Abra de novo e confira.')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Não' }).checked).toBe(true)
  })

  it('"Trocar modelo" com respostas digitadas pede confirmação e volta à escolha', async () => {
    renderFill()
    await start()
    fireEvent.click(screen.getByRole('radio', { name: 'Não' }))

    fireEvent.click(screen.getByRole('button', { name: 'Trocar modelo' }))
    const dialog = await screen.findByRole('dialog', { name: 'Trocar o modelo?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Trocar modelo' }))

    expect(await screen.findByRole('group', { name: 'Modelo da anamnese' })).toBeTruthy()
  })

  it('sair com respostas digitadas pede confirmação', async () => {
    const { router } = renderFill()
    await start()
    fireEvent.click(screen.getByRole('radio', { name: 'Não' }))

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(await screen.findByRole('dialog', { name: 'Sair sem salvar?' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/anamneses/ficha/nova')
  })

  it('sem conexão, "Salvar anamnese" fica desabilitado e o motivo está escrito', async () => {
    renderFill()
    await start()
    const offline = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    window.dispatchEvent(new Event('offline'))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar anamnese' }).disabled).toBe(true))
    expect(screen.getByText('Sem conexão. As respostas continuam aqui; salve quando a conexão voltar.')).toBeTruthy()
    offline.mockRestore()
  })
})

describe('Preencher a ficha: dado de saúde no navegador', () => {
  it('o título da aba nunca leva o nome do paciente', async () => {
    renderFill()
    await screen.findByText('Maria Silva · Design de sorriso, 24/11 às 18:00')
    expect(document.title).not.toMatch(/Maria|Silva/)

    cleanup()
    renderFill()
    await start()

    await waitFor(() => expect(document.title).toContain('Odontologia'))
    expect(document.title).not.toMatch(/Maria|Silva/)
  })

  it('nada é guardado em localStorage nem em sessionStorage', async () => {
    const local = vi.spyOn(Storage.prototype, 'setItem')
    renderFill({ routes: { [CREATE]: () => json({ data: { record: record() } }, { status: 201 }) } })
    await start()
    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }))
    fireEvent.change(screen.getByLabelText('Qual tratamento?'), { target: { value: 'segredo-de-saude' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Diabetes' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar anamnese' }))
    await screen.findByText('ficha')

    expect(local).not.toHaveBeenCalled()
    expect(JSON.stringify({ ...localStorage })).not.toContain('segredo-de-saude')
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('segredo-de-saude')
  })

  it('sem digitação nenhuma chamada renova a sessão; digitar renova no máximo uma vez a cada 5 minutos', async () => {
    const { api } = renderFill()
    await start()
    expect(api.callsTo(ME)).toHaveLength(0)

    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }))
    await waitFor(() => expect(api.callsTo(ME)).toHaveLength(1))
    fireEvent.input(screen.getByLabelText('Qual tratamento?'), { target: { value: 'x' } })
    fireEvent.input(screen.getByLabelText('Qual tratamento?'), { target: { value: 'xy' } })

    expect(api.callsTo(ME)).toHaveLength(1)
  })
})

describe('Preencher a ficha: tela sem uso', () => {
  it('depois de 10 minutos sem interação, o que foi digitado sai da tela; "Abrir de novo" começa do zero', async () => {
    const realNow = Date.now()
    renderFill()
    await start()
    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }))
    fireEvent.change(screen.getByLabelText('Qual tratamento?'), { target: { value: 'segredo-de-saude' } })

    vi.spyOn(Date, 'now').mockReturnValue(realNow + 10 * 60_000 + 5000)

    expect(await screen.findByText(/fechada depois de 10 minutos sem uso/, {}, { timeout: 3000 })).toBeTruthy()
    expect(document.body.textContent).not.toContain('segredo-de-saude')
    expect(screen.queryByRole('button', { name: 'Salvar anamnese' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Abrir de novo' }))

    expect(await screen.findByRole('group', { name: 'Modelo da anamnese' })).toBeTruthy()
  })
})
