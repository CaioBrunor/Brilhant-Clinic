// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StaffAuthContext } from '../../contexts/staffAuthContext.js'
import { FILL, recordSummary, VIEW } from '../../test/anamnesis.js'
import { apiError, json, stubApi } from '../../test/api.js'
import { AppointmentAnamnesis } from './AppointmentAnamnesis.jsx'

const LIST = 'GET /api/admin/anamnesis/appointments/a1/records'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const appointment = (status = 'CONFIRMED') => ({ id: 'a1', status })
const previous = { id: 'r0', appointmentId: 'a0', startsAt: '2026-11-02T15:00:00.000Z', serviceName: 'Botox', patientName: 'Maria Silva', templateTitle: 'Harmonização facial', createdAt: '2026-11-02T15:30:00.000Z' }

function renderBlock({ permissions = FILL, status, data = { records: [], previous: [] }, route } = {}) {
  const api = stubApi({ [LIST]: route ?? (() => json({ data })) })
  render(
    <MemoryRouter>
      <StaffAuthContext value={{ permissions }}>
        <AppointmentAnamnesis appointment={appointment(status)} />
      </StaffAuthContext>
    </MemoryRouter>,
  )

  return api
}

describe('bloco Anamnese da folha da consulta', () => {
  it('sem ficha: "Nenhuma anamnese preenchida." e "Preencher anamnese" (só com fill)', async () => {
    renderBlock()

    expect(await screen.findByText('Nenhuma anamnese preenchida.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Preencher anamnese' }).getAttribute('href')).toBe('/anamneses/ficha/nova?consulta=a1')
    expect(screen.getByText(/Estas respostas são informações de saúde/)).toBeTruthy()

    cleanup()
    renderBlock({ permissions: VIEW })
    await screen.findByText('Nenhuma anamnese preenchida.')

    expect(screen.queryByRole('link', { name: /Preencher/ })).toBeNull()
  })

  it('com fichas: uma linha por ficha com "Abrir" e "Imprimir", e "Preencher outra anamnese"', async () => {
    renderBlock({ data: { records: [recordSummary()], previous: [] } })

    expect(await screen.findByText('Odontologia · 07/12/2026')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Abrir a anamnese Odontologia' }).getAttribute('href')).toBe('/anamneses/ficha/r1')
    expect(screen.getByRole('link', { name: 'Imprimir a anamnese Odontologia' }).getAttribute('href')).toBe('/anamneses/ficha/r1/imprimir')
    expect(screen.getByRole('link', { name: 'Preencher outra anamnese' })).toBeTruthy()
  })

  it('fichas anteriores do mesmo paciente com o nome do paciente em cada linha', async () => {
    renderBlock({ data: { records: [], previous: [previous] } })

    const section = (await screen.findByRole('heading', { level: 4, name: 'Fichas anteriores' })).parentElement

    expect(within(section).getByText('Maria Silva · Harmonização facial · Botox · 02/11/2026')).toBeTruthy()
  })

  it.each(['REQUESTED', 'PENDING_APPROVAL', 'DECLINED', 'CANCELLED'])('consulta %s não mostra o bloco nem chama a API', (status) => {
    const api = renderBlock({ status })

    expect(screen.queryByRole('heading', { name: 'Anamnese' })).toBeNull()
    expect(api.callsTo(LIST)).toHaveLength(0)
  })

  it.each(['COMPLETED', 'NO_SHOW'])('consulta %s mostra o bloco', async (status) => {
    renderBlock({ status })

    expect(await screen.findByRole('heading', { level: 3, name: 'Anamnese' })).toBeTruthy()
  })

  it.each([
    ['CONFIRMED', true],
    ['COMPLETED', true],
    ['NO_SHOW', false],
  ])('consulta %s: "Preencher anamnese" aparece = %s (o servidor só cria ficha em confirmada ou realizada)', async (status, canFill) => {
    renderBlock({ status })
    await screen.findByText('Nenhuma anamnese preenchida.')

    expect(screen.queryByRole('link', { name: 'Preencher anamnese' }) !== null).toBe(canFill)
  })

  it('consulta com falta: a ficha que já existe continua com "Abrir" e "Imprimir", sem "Preencher outra"', async () => {
    renderBlock({ status: 'NO_SHOW', data: { records: [recordSummary()], previous: [] } })

    expect(await screen.findByRole('link', { name: 'Abrir a anamnese Odontologia' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Imprimir a anamnese Odontologia' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Preencher/ })).toBeNull()
  })

  it('sem anamnesis.view, o bloco nem aparece e nada é pedido (nem se existe ficha)', () => {
    const api = renderBlock({ permissions: ['agenda.view'] })

    expect(screen.queryByRole('heading', { name: 'Anamnese' })).toBeNull()
    expect(api.callsTo(LIST)).toHaveLength(0)
  })

  it('503 ANAMNESIS_UNAVAILABLE: diz que está indisponível, e a folha continua', async () => {
    renderBlock({ route: () => apiError(503, 'ANAMNESIS_UNAVAILABLE') })

    expect(await screen.findByText('A anamnese está indisponível no momento. Tente de novo mais tarde.')).toBeTruthy()
  })

  it('403 da janela da recepção: sem texto de resposta, só o erro do bloco', async () => {
    renderBlock({ route: () => apiError(403, 'FORBIDDEN') })

    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy()
  })
})
