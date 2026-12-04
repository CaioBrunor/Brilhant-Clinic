/*
 * Apoio dos testes da Agenda, dos Pedidos e das telas que falam com /appointments e /blocks:
 * consulta no formato do contrato (seção 8.1) e roteamento com a sessão da equipe.
 */
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import { StaffAuthContext } from '../contexts/staffAuthContext.js'
import { DOCK_QUERY, RAIL_QUERY, SERVICES_TABLE_QUERY } from '../layouts/shellQueries.js'
import { sessionFor } from './api.js'

// Terça-feira, 24/11/2026, 12:00 na clínica.
export const NOW = new Date('2026-11-24T15:00:00.000Z')
export const TODAY = '2026-11-24'

export function appointment(overrides = {}) {
  return {
    id: 'a1',
    status: 'REQUESTED',
    source: 'SITE',
    startsAt: '2026-11-24T21:00:00.000Z',
    endsAt: '2026-11-24T22:00:00.000Z',
    service: { id: 's1', name: 'Design de sorriso' },
    professional: { id: 'p1', name: 'Brunna Emanuelly' },
    patient: { type: 'ACCOUNT', name: 'Maria Silva', phone: '+5583988081231' },
    createdAt: '2026-11-23T21:40:00.000Z',
    createdBy: null,
    allowedActions: ['confirm', 'decline'],
    ...overrides,
  }
}

export function block(overrides = {}) {
  return {
    id: 'k1',
    professionalId: 'p1',
    startsAt: '2026-11-24T15:00:00.000Z',
    endsAt: '2026-11-24T17:00:00.000Z',
    allDay: false,
    reason: 'Almoço',
    createdAt: '2026-11-20T12:00:00.000Z',
    ...overrides,
  }
}

/** O jsdom não tem matchMedia: este imita a largura da janela (desktop = 1051 px ou mais: trilho, dock e telas em tabela). */
const DESKTOP_QUERIES = new Set(['(min-width: 64rem)', RAIL_QUERY, DOCK_QUERY, SERVICES_TABLE_QUERY])

export function stubViewport({ desktop = false } = {}) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: desktop && DESKTOP_QUERIES.has(query),
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

/** O jsdom não implementa o <dialog> modal: estes métodos imitam o que o navegador faz. */
export function stubDialog() {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

export function unstubDialog() {
  delete HTMLDialogElement.prototype.showModal
  delete HTMLDialogElement.prototype.close
}

/**
 * Renderiza uma tela na rota `path`, dentro da sessão da equipe (sem chamar a API de sessão).
 * `entry` é o endereço aberto (com a query); `extra` são outras rotas ({ path, element }).
 */
export function renderRoute(element, { staff, path, entry = path, extra = [], auth = {} }) {
  const router = createMemoryRouter([{ path, element }, ...extra], { initialEntries: [entry] })

  render(
    <StaffAuthContext value={{ ...sessionFor(staff), ...auth }}>
      <RouterProvider router={router} />
    </StaffAuthContext>,
  )

  return router
}
