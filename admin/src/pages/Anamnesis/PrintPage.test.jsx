// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { option, question, record, template, VIEW } from '../../test/anamnesis.js'
import { RecordPrintPage } from './RecordPrintPage.jsx'
import { TemplatePrintPage } from './TemplatePrintPage.jsx'

const TEMPLATE = 'GET /api/admin/anamnesis/templates/t1'
const RECORD = 'GET /api/admin/anamnesis/records/r1'

beforeAll(stubDialog)
afterAll(unstubDialog)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const everyType = [
  question({ label: 'Em tratamento?', type: 'SIM_NAO_DETALHE', detailLabel: 'Qual tratamento?' }),
  question({ label: 'Condições?', type: 'MULTIPLA_ESCOLHA', options: [option('Diabetes'), option('Outra'), option('Nenhuma', true)] }),
  question({ label: 'Qual outra?', type: 'TEXTO_CURTO', required: false, showWhen: { optionIndex: 1 } }),
  question({ label: 'Gengiva sangra?', type: 'ESCOLHA_UNICA', options: [option('Nunca'), option('Às vezes')] }),
  question({ label: 'Motivo?', type: 'TEXTO_LONGO' }),
  question({ label: 'Fuma?', type: 'SIM_NAO', required: false }),
]

const ORIGINS = [
  { path: '/anamneses', element: <p>lista de modelos</p> },
  { path: '/anamneses/ficha/:id', element: <p>ficha</p> },
]

function renderTemplate(routes = {}, entry = '/anamneses/modelos/t1/imprimir') {
  stubViewport({ desktop: true })
  stubApi({ [TEMPLATE]: () => json({ data: { template: template({ questions: everyType }) } }), ...routes })

  return renderRoute(<TemplatePrintPage />, {
    staff: OWNER,
    path: '/anamneses/modelos/:id/imprimir',
    entry,
    extra: ORIGINS,
    auth: { permissions: VIEW },
  })
}

function renderRecord(data = record({ questions: everyType, answers: [{ value: true, detail: 'Dipirona' }, [0], null, 1, 'Dor ao mastigar\nhá dois dias', { value: false, detail: null }] }), routes = {}) {
  stubViewport({ desktop: true })
  stubApi({ [RECORD]: () => json({ data: { record: data } }), ...routes })

  return renderRoute(<RecordPrintPage />, {
    staff: OWNER,
    path: '/anamneses/ficha/:id/imprimir',
    entry: '/anamneses/ficha/r1/imprimir',
    extra: ORIGINS,
    auth: { permissions: VIEW },
  })
}

describe('impressão em branco', () => {
  it('cabeçalho em <thead> com o emblema, "Brilhant Clinic", o título e as linhas de paciente e data; rodapé em <tfoot>', async () => {
    renderTemplate()
    const title = await screen.findByRole('heading', { level: 1, name: 'Anamnese: Odontologia' })
    const table = title.closest('table')

    expect(table.tHead.contains(title)).toBe(true)
    expect(table.tHead.querySelector('img.paper__emblem').getAttribute('alt')).toBe('')
    expect(within(table.tHead).getByText('Brilhant Clinic')).toBeTruthy()
    expect(within(table.tHead).getByText('Paciente')).toBeTruthy()
    expect(within(table.tHead).getByText('Data')).toBeTruthy()
    expect(table.tHead.querySelector('.paper__who dd').textContent).toBe('')
    expect(table.tFoot.textContent).toBe('Brilhant Clinic · Anamnese: Odontologia')
  })

  it('cada tipo no papel: caixas, círculos, linhas, 3 linhas na resposta longa; nada marcado', async () => {
    renderTemplate()
    await screen.findByRole('heading', { level: 1 })
    const paper = document.querySelector('.paper')
    const q = (position) => paper.querySelectorAll('.paper__question')[position - 1]

    expect(q(1).querySelectorAll('.paper__yesno .paper__mark--box')).toHaveLength(2)
    expect(within(q(1)).getByText('Qual tratamento?')).toBeTruthy()
    expect(q(2).querySelectorAll('.paper__options .paper__mark--box')).toHaveLength(3)
    expect(q(4).querySelectorAll('.paper__options .paper__mark--circle')).toHaveLength(2)
    expect(q(3).querySelectorAll('.paper__line')).toHaveLength(1)
    expect(q(5).querySelectorAll('.paper__line--long')).toHaveLength(3)
    expect(paper.textContent).not.toContain('X')
    expect(paper.querySelector('.paper__unanswered')).toBeNull()
  })

  it('a pergunta condicional sempre é impressa em branco', async () => {
    renderTemplate()

    expect(await screen.findByText(/Qual outra\?/)).toBeTruthy()
  })

  it('duas linhas de assinatura, sem texto de declaração e sem o nome da profissional', async () => {
    renderTemplate()
    await screen.findByRole('heading', { level: 1 })

    expect(document.querySelectorAll('.paper__sign-line')).toHaveLength(2)
    expect(screen.getByText('Assinatura do paciente')).toBeTruthy()
    expect(screen.getByText('Assinatura da profissional')).toBeTruthy()
    expect(document.querySelector('.paper__sign-name')).toBeNull()
  })

  it('o título do documento é "Anamnese em branco · modelo" e volta ao anterior ao sair', async () => {
    document.title = 'Antes'
    renderTemplate()

    await waitFor(() => expect(document.title).toBe('Anamnese em branco · Odontologia'))
    cleanup()

    expect(document.title).toBe('Antes')
  })

  it('"Imprimir" é um botão: a caixa de impressão não abre sozinha', async () => {
    const print = vi.fn()
    vi.stubGlobal('print', print)
    renderTemplate()
    await screen.findByRole('heading', { level: 1 })

    expect(print).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }))

    expect(print).toHaveBeenCalledOnce()
    expect(screen.getByText('Para salvar em PDF, escolha "Salvar como PDF" na janela de impressão.')).toBeTruthy()
  })

  it('fica fora da casca do painel e não mostra o selo "Provisório"', async () => {
    renderTemplate()
    await screen.findByRole('heading', { level: 1 })

    expect(screen.queryByRole('navigation')).toBeNull()
    expect(document.body.textContent).not.toContain('Provisório')
  })

  it('503: diz que a anamnese está indisponível', async () => {
    renderTemplate({ [TEMPLATE]: () => apiError(503, 'ANAMNESIS_UNAVAILABLE') })

    expect(await screen.findByText('A anamnese está indisponível no momento. Tente de novo mais tarde.')).toBeTruthy()
  })
})

describe('"Voltar" da folha', () => {
  it('aberta direto pelo endereço (sem histórico no painel), a em branco volta à lista de modelos, não sai do painel', async () => {
    const router = renderTemplate()
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses'))
  })

  it('aberta direto pelo endereço, a preenchida volta à ficha', async () => {
    const router = renderRecord()
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses/ficha/r1'))
  })

  it('vinda de outra tela do painel, volta para ela', async () => {
    const router = renderTemplate({}, '/anamneses/ficha/r7')
    await router.navigate('/anamneses/modelos/t1/imprimir')
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses/ficha/r7'))
  })
})

describe('impressão preenchida', () => {
  it('o nome do paciente e a data no cabeçalho; a profissional embaixo da assinatura; aviso de saúde no rodapé', async () => {
    renderRecord()
    const title = await screen.findByRole('heading', { level: 1, name: 'Anamnese: Odontologia' })
    const table = title.closest('table')

    expect(table.tHead.querySelectorAll('.paper__who dd')[0].textContent).toBe('Maria Silva')
    expect(table.tHead.querySelectorAll('.paper__who dd')[1].textContent).toBe('07/12/2026')
    expect(table.tFoot.textContent).toContain('Contém informações de saúde. Guarde com cuidado.')
    expect(document.querySelector('.paper__sign-name').textContent).toBe('Brunna Emanuelly')
  })

  it('X de texto na resposta marcada (e a opção em negrito); a outra fica vazia', async () => {
    renderRecord()
    await screen.findByRole('heading', { level: 1 })
    const paper = document.querySelector('.paper')
    const q = (position) => paper.querySelectorAll('.paper__question')[position - 1]
    const marks = (position) => [...q(position).querySelectorAll('.paper__mark')].map((mark) => mark.textContent)

    expect(marks(1)).toEqual(['X', ''])
    expect(marks(2)).toEqual(['X', '', ''])
    // A pergunta condicional (3) não sai, então a de escolha única é a terceira impressa e "Fuma?", a quinta.
    expect(marks(3)).toEqual(['', 'X'])
    expect(marks(5)).toEqual(['', 'X'])
    expect(q(2).querySelector('[data-marked="true"]').textContent).toContain('Diabetes')
    expect(within(q(2)).getByText(/\(marcada\)/)).toBeTruthy()
    expect(within(q(2)).getAllByText(/\(não marcada\)/)).toHaveLength(2)
  })

  it('o detalhe aparece só com "Sim"; a resposta longa mantém as quebras de linha', async () => {
    renderRecord()
    await screen.findByRole('heading', { level: 1 })
    const paper = document.querySelector('.paper')

    expect(within(paper.querySelectorAll('.paper__question')[0]).getByText('Dipirona')).toBeTruthy()
    expect(paper.querySelector('.paper__long').textContent).toBe('Dor ao mastigar\nhá dois dias')
    // Pergunta 6 respondeu "Não" e não tem detalhe: nada de rótulo.
    cleanup()
    renderRecord(record({ questions: everyType, answers: [{ value: false, detail: null }, [0], null, 0, 'x', null] }))
    await screen.findByRole('heading', { level: 1 })

    expect(screen.queryByText('Qual tratamento?')).toBeNull()
  })

  it('a pergunta condicional só sai se a condição foi cumprida; sem resposta, "Não respondida"', async () => {
    renderRecord()
    await screen.findByRole('heading', { level: 1 })

    expect(screen.queryByText(/Qual outra\?/)).toBeNull()
    expect(document.querySelectorAll('.paper__question')).toHaveLength(5)

    cleanup()
    renderRecord(record({ questions: everyType, answers: [{ value: false, detail: null }, [1], null, 0, 'x', null] }))

    expect(await screen.findByText(/Qual outra\?/)).toBeTruthy()
    expect(screen.getAllByText('Não respondida').length).toBeGreaterThan(0)
  })

  it('SEGURANÇA: o título do documento nunca leva o nome do paciente', async () => {
    renderRecord()

    await waitFor(() => expect(document.title).toBe('Anamnese · Odontologia · 07-12-2026'))
    expect(document.title).not.toMatch(/Maria|Silva/)
    // Nem enquanto carrega, nem em erro.
    cleanup()
    renderRecord(undefined, { [RECORD]: () => apiError(404, 'NOT_FOUND') })
    await screen.findByRole('alert')

    expect(document.title).not.toMatch(/Maria|Silva/)
  })

  it('perto de "Imprimir": o aviso de dados de saúde e de apagar o PDF', async () => {
    renderRecord()
    await screen.findByRole('heading', { level: 1 })

    expect(
      screen.getByText(
        /A folha e o PDF têm dados de saúde\. Guarde em local protegido e descarte quando não precisar mais\..*Se salvar em PDF, apague o arquivo da pasta de downloads depois\. Em computador compartilhado, prefira imprimir em papel\./,
      ),
    ).toBeTruthy()
  })

  it('texto com marcação sai como texto no papel, nunca como HTML', async () => {
    const attack = '<img src=x onerror="window.__pwned=1">'
    renderRecord(record({ questions: [question({ label: attack, type: 'TEXTO_LONGO' })], answers: [attack] }))
    await screen.findByRole('heading', { level: 1 })

    expect(document.querySelector('.paper img:not(.paper__emblem)')).toBeNull()
    expect(document.querySelector('.paper__long').textContent).toBe(attack)
    expect(window.__pwned).toBeUndefined()
  })
})
