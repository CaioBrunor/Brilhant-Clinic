// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { option, question, template, TEMPLATES } from '../../test/anamnesis.js'
import { TemplateEditorPage } from './TemplateEditorPage.jsx'

const CREATE = 'POST /api/admin/anamnesis/templates'
const ONE = 'GET /api/admin/anamnesis/templates/t3'
const SAVE = 'PUT /api/admin/anamnesis/templates/t3'

beforeAll(stubDialog)
afterAll(unstubDialog)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const mine = (overrides = {}) =>
  template({
    id: 't3',
    title: 'Meu modelo',
    builtin: false,
    provisional: false,
    version: 4,
    questions: [
      question({ label: 'Primeira?', type: 'SIM_NAO' }),
      question({ label: 'Condições?', type: 'MULTIPLA_ESCOLHA', options: [option('A'), option('Outra'), option('Nenhuma', true)] }),
      question({ label: 'Qual outra?', type: 'TEXTO_CURTO', required: false, showWhen: { optionIndex: 1 } }),
    ],
    ...overrides,
  })

function renderEditor({ path = '/anamneses/modelos/t3', routes = {} } = {}) {
  stubViewport({ desktop: true })
  const api = stubApi({ [ONE]: () => json({ data: { template: mine() } }), ...routes })
  const router = renderRoute(<TemplateEditorPage />, {
    staff: OWNER,
    path: path.replace('t3', ':id'),
    entry: path,
    auth: { permissions: TEMPLATES },
    extra: [{ path: '/anamneses', element: <p>lista</p> }],
  })

  return { api, router }
}

const block = (position) => screen.getByText(`Pergunta ${position}`).closest('li')
const open = (position) => fireEvent.click(within(block(position)).getByRole('button', { expanded: false }))
const announced = () => screen.getAllByRole('status').map((node) => node.textContent).join(' ')

describe('Editor de modelo: novo', () => {
  it('o título leva o aviso de nome genérico e todos os campos de texto desligam o corretor e o preenchimento', async () => {
    renderEditor({ path: '/anamneses/modelos/novo' })

    const title = await screen.findByLabelText('Título do modelo')

    expect(document.getElementById(title.getAttribute('aria-describedby')).textContent).toContain(
      'O título aparece nas listas e fica ligado a cada ficha. Use nome genérico, sem doença nem condição, e sem dados de pacientes.',
    )
    expect(title.getAttribute('autocomplete')).toBe('off')
    expect(title.getAttribute('spellcheck')).toBe('false')

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar pergunta' }))
    const label = screen.getByLabelText('Texto da pergunta')

    expect(label.getAttribute('autocomplete')).toBe('off')
    expect(label.getAttribute('spellcheck')).toBe('false')
  })

  it('adicionar abre a pergunta com o foco no texto e anuncia; salvar envia o corpo e volta à lista', async () => {
    const { api, router } = renderEditor({ path: '/anamneses/modelos/novo', routes: { [CREATE]: () => json({ data: { template: mine() } }, { status: 201 }) } })
    fireEvent.change(await screen.findByLabelText('Título do modelo'), { target: { value: 'Rotina' } })

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar pergunta' }))

    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Texto da pergunta')))
    expect(announced()).toContain('Pergunta 1 adicionada.')
    fireEvent.change(screen.getByLabelText('Texto da pergunta'), { target: { value: '  Tem alergia?  ' } })
    fireEvent.change(screen.getByLabelText('Tipo de resposta'), { target: { value: 'SIM_NAO_DETALHE' } })
    fireEvent.change(screen.getByLabelText('Texto do detalhe'), { target: { value: 'A quê?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses'))
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).toEqual({
      title: 'Rotina',
      questions: [{ label: 'Tem alergia?', type: 'SIM_NAO_DETALHE', detailLabel: 'A quê?', required: true, options: [], showWhen: null }],
    })
    expect(router.state.location.state).toEqual({ notice: 'saved' })
  })

  it('salvar vazio: avisa quantos campos, abre o bloco com erro, põe o foco no primeiro e não envia', async () => {
    const { api } = renderEditor({ path: '/anamneses/modelos/novo' })
    await screen.findByLabelText('Título do modelo')
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar pergunta' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }))

    expect(await screen.findByText('Corrija 2 campos antes de salvar.')).toBeTruthy()
    expect(screen.getByText('Escreva o título do modelo.')).toBeTruthy()
    expect(screen.getByText('Escreva a pergunta.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Título do modelo')))
    expect(api.callsTo(CREATE)).toHaveLength(0)
  })

  it('um bloco recolhido com erro abre sozinho ao salvar', async () => {
    renderEditor({ path: '/anamneses/modelos/novo' })
    fireEvent.change(await screen.findByLabelText('Título do modelo'), { target: { value: 'Rotina' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar pergunta' }))
    fireEvent.click(within(block(1)).getByRole('button', { expanded: true }))
    expect(screen.queryByLabelText('Texto da pergunta')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }))

    expect(await screen.findByText('Escreva a pergunta.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Texto da pergunta')))
  })

  it('sem nenhuma pergunta: "Adicione pelo menos uma pergunta."', async () => {
    renderEditor({ path: '/anamneses/modelos/novo' })
    fireEvent.change(await screen.findByLabelText('Título do modelo'), { target: { value: 'Rotina' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }))

    expect(await screen.findByText('Adicione pelo menos uma pergunta.')).toBeTruthy()
  })
})

describe('Editor de modelo: editar', () => {
  it('abre com todos os blocos recolhidos, o número, o texto e o resumo de cada pergunta', async () => {
    renderEditor()

    expect(await screen.findByRole('heading', { level: 2, name: 'Perguntas (3)' })).toBeTruthy()
    expect(screen.getAllByRole('button', { expanded: false }).filter((button) => button.className.includes('question-block__toggle'))).toHaveLength(3)
    expect(within(block(2)).getByText('Condições?')).toBeTruthy()
    expect(within(block(2)).getByText('Escolher várias opções · obrigatória')).toBeTruthy()
    expect(screen.getByText('Mudar as perguntas vale para as próximas fichas. As fichas já preenchidas ficam como estão.')).toBeTruthy()
  })

  it('Descer e Subir: o foco acompanha a pergunta, anuncia a posição e os extremos usam aria-disabled', async () => {
    renderEditor()
    await screen.findByText('Pergunta 1')

    const first = within(block(1))
    expect(first.getByRole('button', { name: 'Subir a pergunta 1' }).getAttribute('aria-disabled')).toBe('true')
    expect(first.getByRole('button', { name: 'Subir a pergunta 1' }).disabled).toBe(false)

    fireEvent.click(first.getByRole('button', { name: 'Descer a pergunta 1' }))

    expect(announced()).toContain('Pergunta movida para a posição 2 de 3.')
    const moved = screen.getByText('Primeira?').closest('li')
    await waitFor(() => expect(document.activeElement).toBe(within(moved).getByRole('button', { name: 'Descer a pergunta 2' })))

    fireEvent.click(within(moved).getByRole('button', { name: 'Subir a pergunta 2' }))
    await waitFor(() => expect(document.activeElement).toBe(within(screen.getByText('Primeira?').closest('li')).getByRole('button', { name: 'Subir a pergunta 1' })))
  })

  it('mover a pergunta condicional faz a condição voltar a "Sempre" e anuncia', async () => {
    renderEditor()
    await screen.findByText('Pergunta 3')
    open(3)
    expect(within(block(3)).getByLabelText('Mostrar esta pergunta').value).toBe('option:1')

    fireEvent.click(within(block(2)).getByRole('button', { name: 'Descer a pergunta 2' }))

    expect(announced()).toContain('A pergunta 2 voltou a aparecer sempre.')
  })

  it('a condição oferece as opções da pergunta anterior e manda showWhen', async () => {
    const { api } = renderEditor({ routes: { [SAVE]: () => json({ data: { template: mine() } }) } })
    await screen.findByText('Pergunta 3')
    open(3)
    const select = within(block(3)).getByLabelText('Mostrar esta pergunta')

    expect([...select.options].map((item) => item.textContent)).toEqual(['Sempre', 'Só se marcarem «A»', 'Só se marcarem «Outra»', 'Só se marcarem «Nenhuma»'])
    fireEvent.change(select, { target: { value: 'option:2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }))

    await waitFor(() => expect(api.callsTo(SAVE)).toHaveLength(1))
    const body = JSON.parse(api.callsTo(SAVE)[0][1].body)
    expect(body.version).toBe(4)
    expect(body.questions[2].showWhen).toEqual({ optionIndex: 2 })
    expect(body.questions[1].options[2]).toEqual({ label: 'Nenhuma', exclusive: true })
  })

  it('excluir: confirma ("Ela sai do modelo..."), anuncia, e o foco vai à pergunta que ocupou o lugar', async () => {
    renderEditor()
    await screen.findByText('Pergunta 1')

    fireEvent.click(within(block(1)).getByRole('button', { name: 'Excluir a pergunta 1' }))
    const dialog = await screen.findByRole('dialog', { name: 'Excluir a pergunta 1?' })
    expect(within(dialog).getByText('Ela sai do modelo. As fichas já preenchidas não mudam.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir pergunta' }))

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Perguntas (2)' })).toBeTruthy())
    expect(announced()).toContain('Pergunta excluída. Agora são 2.')
    await waitFor(() => expect(document.activeElement).toBe(within(block(1)).getByRole('button', { name: /Condições\?/ })))
  })

  it('trocar o tipo de uma pergunta com opções escritas pede confirmação e apaga as opções', async () => {
    renderEditor()
    await screen.findByText('Pergunta 2')
    open(2)

    fireEvent.change(within(block(2)).getByLabelText('Tipo de resposta'), { target: { value: 'TEXTO_CURTO' } })
    const dialog = await screen.findByRole('dialog', { name: 'Trocar o tipo de resposta?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Trocar o tipo' }))

    await waitFor(() => expect(within(block(2)).queryByLabelText('Opção 1')).toBeNull())
    expect(within(block(2)).getByLabelText('Tipo de resposta').value).toBe('TEXTO_CURTO')
  })

  it('duas opções no mínimo, repetida recusada, e a exclusiva só aparece em "várias opções"', async () => {
    const { api } = renderEditor()
    await screen.findByText('Pergunta 2')
    open(2)
    const body = within(block(2))
    expect(body.getAllByRole('checkbox', { name: 'Se marcar esta, as outras desmarcam' })).toHaveLength(3)

    fireEvent.change(body.getByLabelText('Opção 2'), { target: { value: 'a' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }))

    expect(await screen.findByText('Esta opção já existe.')).toBeTruthy()
    expect(api.callsTo(SAVE)).toHaveLength(0)
  })

  it('409 do modelo mudado por outra pessoa: avisa e oferece recarregar', async () => {
    renderEditor({ routes: { [SAVE]: () => apiError(409, 'ANAMNESIS_TEMPLATE_CHANGED') } })
    await screen.findByText('Pergunta 1')
    fireEvent.change(screen.getByLabelText('Título do modelo'), { target: { value: 'Outro título' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }))

    expect(await screen.findByText(/atualizado por outra pessoa/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Recarregar o modelo' })).toBeTruthy()
  })

  it('404 ao abrir: volta à lista com o aviso de que o modelo não existe mais', async () => {
    const { router } = renderEditor({ routes: { [ONE]: () => apiError(404, 'NOT_FOUND') } })

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses'))
    expect(router.state.location.state).toEqual({ notice: 'gone' })
  })

  it('sair com mudanças pede confirmação; "Continuar editando" fica na página', async () => {
    const { router } = renderEditor()
    fireEvent.change(await screen.findByLabelText('Título do modelo'), { target: { value: 'Mudei' } })

    fireEvent.click(screen.getByRole('link', { name: 'Cancelar' }))

    const dialog = await screen.findByRole('dialog', { name: 'Sair sem salvar?' })
    expect(within(dialog).getByText('As mudanças deste modelo serão perdidas.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Continuar editando' }))
    expect(router.state.location.pathname).toBe('/anamneses/modelos/t3')

    fireEvent.click(screen.getByRole('link', { name: 'Cancelar' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Sair sem salvar?' })).getByRole('button', { name: 'Sair sem salvar' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses'))
  })

  it('sem mudanças, sair não pede nada', async () => {
    const { router } = renderEditor()
    await screen.findByText('Pergunta 1')

    fireEvent.click(screen.getByRole('link', { name: 'Cancelar' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses'))
  })

  it('sem conexão, "Salvar modelo" fica desabilitado e o motivo está escrito', async () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    renderEditor()
    await screen.findByText('Pergunta 1')

    expect(screen.getByRole('button', { name: 'Salvar modelo' }).disabled).toBe(true)
    expect(screen.getByText('Sem conexão. Volte a ficar online para salvar.')).toBeTruthy()
    online.mockRestore()
  })
})

describe('Editor de modelo: pronto, só leitura', () => {
  it('mostra o aviso, "Duplicar para editar" e as perguntas como texto, sem Subir, Descer nem Excluir', async () => {
    renderEditor({ routes: { [ONE]: () => json({ data: { template: template({ id: 't3' }) } }) } })

    expect(await screen.findByText('Modelo pronto: não dá para mudar. Duplique para editar.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Duplicar para editar' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Imprimir em branco' }).getAttribute('href')).toBe('/anamneses/modelos/t3/imprimir')
    expect(screen.queryByRole('button', { name: /Subir|Descer|Excluir/ })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getAllByText('Diabetes').length).toBeGreaterThan(0)
    expect(screen.getByText('Só se marcarem «Outra»')).toBeTruthy()
  })
})
