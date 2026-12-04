// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiError, json, stubApi } from '../../test/api.js'
import { appointment, block, NOW } from '../../test/agenda.jsx'
import { DayAgendaCard } from './DayAgendaCard.jsx'

const APPOINTMENTS = 'GET /api/admin/appointments'
const BLOCKS = 'GET /api/admin/blocks'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function renderCard({ dayKey = '2026-11-24', list = [], blocks = [], routes = {} } = {}) {
  const api = stubApi({
    [APPOINTMENTS]: () => json({ data: { appointments: list } }),
    [BLOCKS]: () => json({ data: { blocks } }),
    ...routes,
  })
  const view = render(<DayAgendaCard dayKey={dayKey} reloadToken={0} />)

  return { api, view }
}

describe('DayAgendaCard', () => {
  it('título com a data, em lista compacta de somente leitura (sem botões de abrir)', async () => {
    renderCard({ list: [appointment()] })

    expect(await screen.findByRole('heading', { level: 2, name: 'Agenda de ter., 24 de nov.' })).toBeTruthy()
    expect(screen.getByText('18:00–19:00')).toBeTruthy()
    expect(screen.getByText('Maria Silva')).toBeTruthy()
    expect(screen.getByText('Design de sorriso')).toBeTruthy()
    expect(screen.getByText('Aguardando confirmação')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('mostra os bloqueios do dia como faixa, na ordem do horário', async () => {
    renderCard({ list: [appointment({ startsAt: '2026-11-24T12:00:00.000Z', endsAt: '2026-11-24T13:00:00.000Z' })], blocks: [block()] })

    await screen.findByText('Bloqueado das 12:00 às 14:00')
    const items = screen.getAllByRole('listitem')
    expect(within(items[0]).getByText('Maria Silva')).toBeTruthy()
    expect(within(items[1]).getByText('Bloqueado das 12:00 às 14:00')).toBeTruthy()
  })

  it('pede só aquele dia (consultas e bloqueios)', async () => {
    const { api } = renderCard({ dayKey: '2026-12-02' })
    await screen.findByText('Nenhuma consulta neste dia.')

    expect(new URL(api.callsTo(APPOINTMENTS)[0][0], 'http://x').search).toBe('?from=2026-12-02&to=2026-12-02')
    expect(new URL(api.callsTo(BLOCKS)[0][0], 'http://x').search).toBe('?from=2026-12-02&to=2026-12-02')
  })

  it('dia vazio: "Nenhuma consulta neste dia."', async () => {
    renderCard()

    expect(await screen.findByText('Nenhuma consulta neste dia.')).toBeTruthy()
  })

  it('erro ao carregar: aviso discreto', async () => {
    renderCard({ routes: { [APPOINTMENTS]: () => apiError(500, 'INTERNAL_ERROR') } })

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível carregar a agenda do dia.')
  })

  it('recarrega quando o reloadToken muda (depois de um 409)', async () => {
    const { api, view } = renderCard()
    await screen.findByText('Nenhuma consulta neste dia.')

    view.rerender(<DayAgendaCard dayKey="2026-11-24" reloadToken={1} />)
    await screen.findByText('Nenhuma consulta neste dia.')

    expect(api.callsTo(APPOINTMENTS)).toHaveLength(2)
  })
})
