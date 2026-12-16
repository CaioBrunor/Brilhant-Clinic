// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { FILL, question, record, VIEW } from '../../test/anamnesis.js'
import { EditRecordPage } from './EditRecordPage.jsx'
import { ViewPage } from './ViewPage.jsx'

const ONE = 'GET /api/admin/anamnesis/records/r1'
const SAVE = 'PUT /api/admin/anamnesis/records/r1'

beforeAll(stubDialog)
afterAll(unstubDialog)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderView({ permissions = FILL, routes = {}, state, element = <ViewPage />, path = '/anamneses/ficha/:id', entry = '/anamneses/ficha/r1' } = {}) {
  stubViewport({ desktop: true })
  const api = stubApi({ [ONE]: () => json({ data: { record: record() } }), ...routes })
  const router = renderRoute(element, {
    staff: OWNER,
    path,
    entry: state ? { pathname: entry, state } : entry,
    auth: { permissions },
    extra: [{ path: '/anamneses/ficha/:id', element: <p>ficha</p> }],
  })

  return { api, router }
}

describe('Ver a ficha', () => {
  it('título com o modelo (e não o paciente), linha do paciente, privacidade e perguntas com respostas', async () => {
    renderView()

    expect(await screen.findByRole('heading', { level: 1, name: 'Anamnese · Odontologia' })).toBeTruthy()
    expect(screen.getByText('Maria Silva · preenchida em 07/12/2026 por Brunna Emanuelly')).toBeTruthy()
    expect(screen.getByText('Estas respostas são informações de saúde. Ficam guardadas com acesso restrito e são usadas só para o atendimento.')).toBeTruthy()
    expect(screen.getByText('Sim: Dipirona')).toBeTruthy()
    expect(screen.getByText('Asma')).toBeTruthy()
    expect(within(screen.getByText(/Você tem ou já teve/).closest('div')).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Diabetes', 'Outra'])
    await waitFor(() => expect(document.title).toBe('Anamnese · Odontologia · Painel Brilhant Clinic'))
    expect(document.title).not.toMatch(/Maria|Silva/)
  })

  it('pergunta condicional escondida não aparece e "sem resposta" diz "Não respondida"', async () => {
    renderView({
      routes: {
        [ONE]: () => json({ data: { record: record({ answers: [{ value: false, detail: null }, [0], null] }) } }),
      },
    })

    await screen.findByText('Não')
    expect(screen.queryByText(/qual condição/)).toBeNull()

    cleanup()
    renderView({ routes: { [ONE]: () => json({ data: { record: record({ answers: [{ value: false, detail: null }, [1], null] }) } }) } })

    expect(await screen.findByText(/qual condição/)).toBeTruthy()
    expect(screen.getByText('Não respondida')).toBeTruthy()
  })

  it('"Imprimir" sempre; "Editar" só com anamnesis.fill', async () => {
    renderView()

    expect((await screen.findByRole('link', { name: 'Imprimir' })).getAttribute('href')).toBe('/anamneses/ficha/r1/imprimir')
    expect(screen.getByRole('link', { name: 'Editar' }).getAttribute('href')).toBe('/anamneses/ficha/r1/editar')

    cleanup()
    renderView({ permissions: VIEW })
    await screen.findByRole('link', { name: 'Imprimir' })

    expect(screen.queryByRole('link', { name: 'Editar' })).toBeNull()
  })

  it('quem editou e quando aparece; o aviso de "Anamnese salva." vem do estado da rota', async () => {
    renderView({
      state: { notice: 'saved' },
      routes: { [ONE]: () => json({ data: { record: record({ editedAt: '2026-12-08T15:00:00.000Z', editedBy: { id: 's2', name: 'Maria Souza' } }) } }) },
    })

    expect(await screen.findByText('Editada em 08/12/2026 por Maria Souza.')).toBeTruthy()
    expect(screen.getByText('Anamnese salva.')).toBeTruthy()
  })

  it('texto com marcação aparece como texto, nunca como HTML', async () => {
    const attack = '<img src=x onerror="window.__pwned=1"><b>negrito</b>'
    renderView({
      routes: {
        [ONE]: () =>
          json({
            data: {
              record: record({
                questions: [question({ label: `<script>alert(1)</script> ${attack}`, type: 'TEXTO_LONGO' })],
                answers: [attack],
              }),
            },
          }),
      },
    })

    await screen.findByRole('heading', { level: 1 })

    expect(document.querySelector('.anamnesis-answers img, .anamnesis-answers b, .anamnesis-answers script')).toBeNull()
    expect(document.querySelector('.anamnesis-answers__text').textContent).toBe(attack)
    expect(window.__pwned).toBeUndefined()
  })

  it.each([
    [404, 'NOT_FOUND', 'Esta ficha não existe.'],
    [403, 'FORBIDDEN', 'Esta ficha é de uma consulta fora do período que você pode ver.'],
    [503, 'ANAMNESIS_UNAVAILABLE', 'A anamnese está indisponível no momento. Tente de novo mais tarde.'],
  ])('%i %s: mostra a mensagem certa', async (status, code, text) => {
    renderView({ routes: { [ONE]: () => apiError(status, code) } })

    expect(await screen.findByText(text)).toBeTruthy()
  })

  it('429 do limite de leituras: diz quanto esperar', async () => {
    renderView({ routes: { [ONE]: () => apiError(429, 'TOO_MANY_REQUESTS', 'x', { 'Retry-After': '1800' }) } })

    expect(await screen.findByText('Muitos pedidos em pouco tempo. Tente de novo em 30 minutos.')).toBeTruthy()
  })

  it('depois de 10 minutos sem uso a ficha sai da tela e abrir de novo é uma leitura nova', async () => {
    const realNow = Date.now()
    const { api } = renderView()
    await screen.findByText('Sim: Dipirona')

    vi.spyOn(Date, 'now').mockReturnValue(realNow + 10 * 60_000 + 5000)
    await screen.findByText(/fechada depois de 10 minutos sem uso/, {}, { timeout: 3000 })
    expect(screen.queryByText('Sim: Dipirona')).toBeNull()
    Date.now.mockRestore()

    fireEvent.click(screen.getByRole('button', { name: 'Abrir de novo' }))

    expect(await screen.findByText('Sim: Dipirona')).toBeTruthy()
    expect(api.callsTo(ONE)).toHaveLength(2)
  })
})

describe('Editar a ficha', () => {
  const editor = (options = {}) =>
    renderView({ element: <EditRecordPage />, path: '/anamneses/ficha/:id/editar', entry: '/anamneses/ficha/r1/editar', ...options })

  it('abre com as perguntas copiadas na ficha e as respostas já preenchidas', async () => {
    editor()

    expect(await screen.findByRole('heading', { level: 1, name: 'Odontologia' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Sim' }).checked).toBe(true)
    expect(screen.getByLabelText('Qual tratamento?').value).toBe('Dipirona')
    expect(screen.getByRole('checkbox', { name: 'Diabetes' }).checked).toBe(true)
    expect(screen.getByLabelText(/Se marcou "Outra"/).value).toBe('Asma')
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeTruthy()
  })

  it('salva com a versão que viu e volta à ficha com "Anamnese atualizada."', async () => {
    const { api, router } = editor({ routes: { [SAVE]: () => json({ data: { record: record({ version: 2 }) } }) } })
    fireEvent.change(await screen.findByLabelText('Qual tratamento?'), { target: { value: 'Paracetamol' } })

    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses/ficha/r1'))
    expect(JSON.parse(api.callsTo(SAVE)[0][1].body)).toEqual({ version: 1, answers: [{ value: true, detail: 'Paracetamol' }, [0, 1], 'Asma'] })
    expect(router.state.location.state).toEqual({ notice: 'updated' })
  })

  it('409 ANAMNESIS_CHANGED: avisa e não sai da edição', async () => {
    const { router } = editor({ routes: { [SAVE]: () => apiError(409, 'ANAMNESIS_CHANGED') } })
    fireEvent.change(await screen.findByLabelText('Qual tratamento?'), { target: { value: 'Outro' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Esta anamnese foi atualizada por outra pessoa. Confira e salve de novo.')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/anamneses/ficha/r1/editar')
  })

  it('o que a pessoa não alterou não pede confirmação ao sair', async () => {
    editor()
    await screen.findByRole('heading', { level: 1, name: 'Odontologia' })
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('dialog', { name: 'Sair sem salvar?' })).toBeNull()
  })
})
