// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { entriesByDay } from '../../utils/agendaDay.js'
import { DayTable } from './DayTable.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// A coluna do procedimento só existe a partir de xl (80rem): o resto do tempo ela some por CSS.
function stubWideScreen(matches) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: query === '(min-width: 80rem)' && matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const DAY = '2026-11-24'

const appointment = (id, startsAt, endsAt, overrides = {}) => ({
  id,
  status: 'CONFIRMED',
  source: 'SITE',
  startsAt,
  endsAt,
  service: { id: 's1', name: 'Botox' },
  professional: { id: 'p1', name: 'Brunna Emanuelly' },
  patient: { type: 'ACCOUNT', name: `Paciente ${id}`, phone: '+5583988081231' },
  createdAt: null,
  createdBy: null,
  allowedActions: [],
  ...overrides,
})

function renderDay({ appointments = [], blocks = [], today = false, onOpen = () => {} } = {}) {
  const entries = entriesByDay([DAY], appointments, blocks).get(DAY)
  render(<DayTable dayKey={DAY} entries={entries} today={today} onOpen={onOpen} />)
}

describe('DayTable', () => {
  it('cabeçalho do dia por extenso, com "Hoje" quando for hoje e a contagem', () => {
    renderDay({
      today: true,
      appointments: [appointment('a', '2026-11-24T12:00:00Z', '2026-11-24T13:00:00Z'), appointment('b', '2026-11-24T14:00:00Z', '2026-11-24T15:00:00Z')],
    })

    expect(screen.getByRole('heading', { level: 2, name: /Terça-feira, 24 de novembro/ })).toBeTruthy()
    expect(screen.getByText('Hoje')).toBeTruthy()
    expect(screen.getByText('2 consultas')).toBeTruthy()
  })

  it('dia sem consultas: "Sem consultas" e nenhuma tabela', () => {
    renderDay()

    expect(screen.getByText('Sem consultas')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('a tabela é nomeada pelo dia e tem as cinco colunas, com o cabeçalho de cada uma', () => {
    renderDay({ appointments: [appointment('a', '2026-11-24T12:00:00Z', '2026-11-24T13:00:00Z')] })

    const table = screen.getByRole('table', { name: /Consultas de terça-feira, 24 de novembro/ })
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Horário',
      'Paciente',
      'Telefone',
      'Procedimento',
      'Estado',
    ])
  })

  it('cada consulta é uma linha: hora, paciente (botão), telefone em texto, procedimento e estado', () => {
    renderDay({ appointments: [appointment('a', '2026-11-24T12:00:00Z', '2026-11-24T13:00:00Z', { status: 'REQUESTED' })] })

    const row = screen.getByRole('button', { name: 'Paciente a' }).closest('tr')
    expect(within(row).getByText('09:00–10:00')).toBeTruthy()
    expect(within(row).getByText('(83) 98808-1231')).toBeTruthy()
    expect(within(row).getAllByText('Botox').length).toBeGreaterThan(0)
    expect(within(row).getByText('Aguardando confirmação')).toBeTruthy()
    expect(within(row).queryByRole('link')).toBeNull()
    expect(row.getAttribute('data-attention')).toBe('true')
  })

  it('o botão do nome abre o detalhe daquela consulta (o teclado usa esse botão)', () => {
    const onOpen = vi.fn()
    const data = appointment('a', '2026-11-24T12:00:00Z', '2026-11-24T13:00:00Z')
    renderDay({ appointments: [data], onOpen })

    fireEvent.click(screen.getByRole('button', { name: 'Paciente a' }))

    expect(onOpen).toHaveBeenCalledWith(data)
  })

  it('consulta por fora leva o selo ao lado do nome', () => {
    renderDay({ appointments: [appointment('a', '2026-11-24T12:00:00Z', '2026-11-24T13:00:00Z', { source: 'OFFSITE' })] })

    expect(screen.getByText('Por fora')).toBeTruthy()
  })

  it('bloqueio ocupa a linha inteira, na ordem do horário', () => {
    renderDay({
      appointments: [appointment('a', '2026-11-24T12:00:00Z', '2026-11-24T13:00:00Z'), appointment('c', '2026-11-24T18:00:00Z', '2026-11-24T19:00:00Z')],
      blocks: [{ id: 'k', startsAt: '2026-11-24T15:00:00Z', endsAt: '2026-11-24T17:00:00Z', allDay: false, reason: 'Almoço' }],
    })

    const rows = screen.getAllByRole('row').slice(1)
    expect(rows).toHaveLength(3)
    expect(within(rows[1]).getByText('Bloqueado das 12:00 às 14:00')).toBeTruthy()
    expect(rows[1].querySelector('td').getAttribute('colspan')).toBe('5')
    expect(within(rows[0]).getByRole('button', { name: 'Paciente a' })).toBeTruthy()
    expect(within(rows[2]).getByRole('button', { name: 'Paciente c' })).toBeTruthy()
  })

  it('abaixo de xl a coluna do procedimento some e a linha do bloqueio ocupa só as quatro que restam', () => {
    stubWideScreen(false)
    renderDay({ blocks: [{ id: 'k', startsAt: '2026-11-24T15:00:00Z', endsAt: '2026-11-24T17:00:00Z', allDay: false, reason: 'Almoço' }] })

    expect(screen.getAllByRole('row')[1].querySelector('td').getAttribute('colspan')).toBe('4')
  })

  it('a partir de xl a linha do bloqueio ocupa as cinco colunas', () => {
    stubWideScreen(true)
    renderDay({ blocks: [{ id: 'k', startsAt: '2026-11-24T15:00:00Z', endsAt: '2026-11-24T17:00:00Z', allDay: false, reason: 'Almoço' }] })

    expect(screen.getAllByRole('row')[1].querySelector('td').getAttribute('colspan')).toBe('5')
  })

  it('dia só com bloqueio mostra a faixa e a contagem "Nenhuma consulta"', () => {
    renderDay({ blocks: [{ id: 'k', startsAt: '2026-11-24T03:00:00Z', endsAt: '2026-11-25T03:00:00Z', allDay: true, reason: null }] })

    expect(screen.getByText('Dia inteiro bloqueado')).toBeTruthy()
    expect(screen.getByText('Nenhuma consulta')).toBeTruthy()
  })
})
