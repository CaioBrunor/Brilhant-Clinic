// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { stubDialog, renderRoute, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { summary, TEMPLATES, template } from '../../test/anamnesis.js'
import { AnamnesisPage } from './AnamnesisPage.jsx'

const LIST = 'GET /api/admin/anamnesis/templates'

beforeAll(stubDialog)
afterAll(unstubDialog)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const odonto = template()
const harmonization = template({ id: 't2', title: 'Harmonização facial', provisional: false, questions: template().questions.slice(0, 2) })
const mine = template({ id: 't3', title: 'Meu modelo', builtin: false, provisional: false })

function renderPage({ templates = [odonto, harmonization, mine].map(summary), routes = {} } = {}) {
  stubViewport({ desktop: true })
  const api = stubApi({ [LIST]: () => json({ data: { templates } }), ...routes })
  const router = renderRoute(<AnamnesisPage />, {
    staff: OWNER,
    path: '/anamneses',
    auth: { permissions: TEMPLATES },
    extra: [{ path: '/anamneses/modelos/:id', element: <p>editor</p> }, { path: '/anamneses/modelos/novo', element: <p>novo</p> }],
  })

  return { api, router }
}

describe('Anamneses: lista de modelos', () => {
  it('duas seções com contagem, o aviso dos rascunhos e os chips de estado', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { level: 2, name: 'Modelos prontos (2)' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Meus modelos (1)' })).toBeTruthy()
    expect(screen.getByText('Estes modelos são rascunhos para você revisar. Confira as perguntas antes de usar com pacientes.')).toBeTruthy()
    expect(screen.getAllByText('Provisório')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Novo modelo' }).getAttribute('href')).toBe('/anamneses/modelos/novo')
  })

  it('sem modelos próprios, o vazio convida a criar ou duplicar', async () => {
    renderPage({ templates: [odonto].map(summary) })

    expect(await screen.findByText('Você ainda não criou modelos.')).toBeTruthy()
    expect(screen.getByText('Crie um do zero ou duplique um modelo pronto e ajuste.')).toBeTruthy()
  })

  it('"Revisei" grava a revisão, avisa e recarrega a lista', async () => {
    let reviewed = false
    const { api } = renderPage({
      routes: {
        [LIST]: () => json({ data: { templates: [summary({ ...odonto, provisional: !reviewed })] } }),
        'POST /api/admin/anamnesis/templates/t1/review': () => {
          reviewed = true
          return json({ data: { template: { ...odonto, provisional: false } } })
        },
      },
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Revisei o modelo Odontologia' }))

    expect(await screen.findByText('Revisão registrada: Odontologia.')).toBeTruthy()
    await waitFor(() => expect(screen.queryByText('Provisório')).toBeNull())
    expect(api.callsTo(LIST)).toHaveLength(2)
  })

  it('"Ocultar" manda active false e avisa que saiu da escolha da ficha', async () => {
    const { api } = renderPage({
      routes: { 'PATCH /api/admin/anamnesis/templates/t1': () => json({ data: { template: { ...odonto, active: false } } }) },
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Ocultar o modelo Odontologia' }))

    expect(await screen.findByText('O modelo Odontologia saiu da escolha da ficha.')).toBeTruthy()
    expect(JSON.parse(api.callsTo('PATCH /api/admin/anamnesis/templates/t1')[0][1].body)).toEqual({ active: false })
  })

  it('"Duplicar" cria "Cópia de ..." com as mesmas perguntas e leva ao editor da cópia', async () => {
    const { api, router } = renderPage({
      routes: {
        'GET /api/admin/anamnesis/templates/t1': () => json({ data: { template: odonto } }),
        'POST /api/admin/anamnesis/templates': () => json({ data: { template: { ...odonto, id: 't9', builtin: false } } }, { status: 201 }),
      },
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Duplicar o modelo Odontologia' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/anamneses/modelos/t9'))
    const body = JSON.parse(api.callsTo('POST /api/admin/anamnesis/templates')[0][1].body)
    expect(body.title).toBe('Cópia de Odontologia')
    expect(body.questions).toHaveLength(3)
    expect(body.questions[1].options[2]).toEqual({ label: 'Nenhuma', exclusive: true })
    expect(router.state.location.state).toEqual({ notice: 'copied' })
  })

  it('503 ANAMNESIS_UNAVAILABLE: diz que a anamnese está indisponível', async () => {
    renderPage({ routes: { [LIST]: () => apiError(503, 'ANAMNESIS_UNAVAILABLE') } })

    expect(await screen.findByText('A anamnese está indisponível no momento. Tente de novo mais tarde.')).toBeTruthy()
    expect(within(screen.getByRole('alert')).getByText(/indisponível/)).toBeTruthy()
  })
})
