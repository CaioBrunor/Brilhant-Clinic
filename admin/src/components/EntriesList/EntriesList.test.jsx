// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EntriesList } from './EntriesList.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const plain = (text) => text.replace(/ /g, ' ')

const manual = {
  id: 'e1',
  kind: 'EXPENSE',
  amountCents: 8000,
  occurredOn: '2026-11-20',
  category: 'Material',
  description: 'Luvas',
  marketing: false,
  fixedExpense: null,
  appointment: null,
}
const generated = {
  id: 'e3',
  kind: 'EXPENSE',
  amountCents: 250000,
  occurredOn: '2026-11-05',
  category: 'Aluguel',
  description: null,
  marketing: false,
  fixedExpense: { id: 'f1', dayOfMonth: 5 },
  appointment: null,
}
const income = {
  id: 'e2',
  kind: 'INCOME',
  amountCents: 15000,
  occurredOn: '2026-11-22',
  category: null,
  description: null,
  marketing: false,
  fixedExpense: null,
  appointment: { id: 'a1', startsAt: '2026-11-22T12:00:00.000Z', serviceName: 'Botox', patientName: 'Maria Silva' },
}

function stubViewport(desktop) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: query === '(min-width: 64rem)' ? desktop : false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

function renderList(entries, { desktop = true, editableFixedIds } = {}) {
  stubViewport(desktop)
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onFixValue: vi.fn(), onEditFixed: vi.fn() }
  render(<EntriesList entries={entries} online editableFixedIds={editableFixedIds} {...handlers} />)

  return handlers
}

describe('EntriesList: desktop (tabela)', () => {
  it('colunas Data, Descrição, Tipo, Valor e Ações, numa tabela nomeada', () => {
    renderList([manual])

    const table = screen.getByRole('table', { name: 'Lançamentos do mês' })
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Data',
      'Descrição',
      'Tipo',
      'Valor',
      'Ações',
    ])
  })

  it('gasto: tipo em texto e ícone, valor com "−" e categoria; a data em dia/mês', () => {
    renderList([manual])

    const row = screen.getByText('Luvas').closest('tr')
    expect(within(row).getByText('20/11')).toBeTruthy()
    expect(within(row).getByText('Gasto variável')).toBeTruthy()
    expect(plain(within(row).getByText(/R\$/).textContent)).toBe('− R$ 80,00')
    expect(within(row).getByText('Material')).toBeTruthy()
  })

  it('ganho: valor com "+" e a consulta de origem', () => {
    renderList([income])

    const row = screen.getByText('Consulta: Botox').closest('tr')
    expect(within(row).getByText('Ganho')).toBeTruthy()
    expect(plain(within(row).getByText(/R\$/).textContent)).toBe('+ R$ 150,00')
  })

  it('o valor é tabular e fica na coluna da direita', () => {
    renderList([manual])

    expect(screen.getByText(/R\$/).closest('td').className).toContain('entries-list__amount')
  })

  it('gasto com divulgação leva a marca em texto', () => {
    renderList([{ ...manual, marketing: true }])

    expect(screen.getByText('Divulgação')).toBeTruthy()
  })
})

describe('EntriesList: ações', () => {
  it('lançamento manual: Editar e Apagar (com nome acessível específico)', () => {
    const { onEdit, onDelete } = renderList([manual])

    fireEvent.click(screen.getByRole('button', { name: 'Editar o lançamento: Luvas' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apagar o lançamento: Luvas' }))

    expect(onEdit).toHaveBeenCalledWith(manual)
    expect(onDelete).toHaveBeenCalledWith(manual)
  })

  it('ganho de consulta: SEM Editar nem Apagar; só "Corrigir valor"', () => {
    const { onFixValue } = renderList([income])

    expect(screen.queryByRole('button', { name: /^Editar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Apagar/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Corrigir valor da consulta de Maria Silva' }))

    expect(onFixValue).toHaveBeenCalledWith(income)
  })

  it('sem conexão, as ações ficam desabilitadas', () => {
    stubViewport(true)
    render(<EntriesList entries={[manual, income]} online={false} onEdit={() => {}} onDelete={() => {}} onFixValue={() => {}} />)

    expect(screen.getAllByRole('button').every((button) => button.hasAttribute('disabled'))).toBe(true)
  })
})

describe('EntriesList: gasto que entrou sozinho (de um gasto fixo)', () => {
  it('chip "Gasto fixo" e a linha "Entrou sozinho · todo dia 5"', () => {
    renderList([generated, manual], { editableFixedIds: new Set(['f1']) })

    const row = screen.getByText('Aluguel').closest('tr')
    expect(within(row).getByText('Gasto fixo')).toBeTruthy()
    expect(within(row).getByText('Entrou sozinho · todo dia 5')).toBeTruthy()
    expect(within(screen.getByText('Luvas').closest('tr')).getByText('Gasto variável')).toBeTruthy()
  })

  it('só "Editar gasto fixo": sem Corrigir, sem Apagar', () => {
    const { onEditFixed } = renderList([generated], { editableFixedIds: new Set(['f1']) })

    expect(screen.queryByRole('button', { name: /^Apagar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Editar o lançamento/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Editar gasto fixo: Aluguel' }))

    expect(onEditFixed).toHaveBeenCalledWith(generated)
  })

  it('gasto fixo já encerrado (fora dos editáveis): nenhuma ação', () => {
    renderList([generated], { editableFixedIds: new Set() })

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('no celular também', () => {
    renderList([generated], { desktop: false, editableFixedIds: new Set(['f1']) })

    expect(screen.getByText('Entrou sozinho · todo dia 5')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Editar gasto fixo: Aluguel' })).toBeTruthy()
  })
})

describe('EntriesList: celular (linhas)', () => {
  it('sem tabela: uma linha por lançamento, com data, descrição, tipo, valor e ações', () => {
    renderList([manual, income], { desktop: false })

    expect(screen.queryByRole('table')).toBeNull()
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0]).getByText('20/11')).toBeTruthy()
    expect(within(items[0]).getByText('Luvas')).toBeTruthy()
    expect(within(items[0]).getByText('Gasto variável')).toBeTruthy()
    expect(plain(within(items[0]).getByText(/R\$/).textContent)).toBe('− R$ 80,00')
    expect(within(items[0]).getByRole('button', { name: 'Editar o lançamento: Luvas' })).toBeTruthy()
    expect(within(items[1]).getByText('Consulta: Botox')).toBeTruthy()
    expect(within(items[1]).getByRole('button', { name: /Corrigir valor/ })).toBeTruthy()
  })

  it('o texto digitado é só texto: HTML não vira marcação', () => {
    renderList([{ ...manual, description: '<img src=x onerror=alert(1)>' }], { desktop: false })

    expect(document.querySelector('img')).toBeNull()
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy()
  })
})
