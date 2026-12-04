/*
 * Apoio dos testes: simula a API do painel (o servidor ainda não existe nesta fatia, então os
 * testes seguem o contrato de docs/painel-administrativo.md, seção 8).
 */
import { vi } from 'vitest'

export function json(body, init = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
}

export const apiError = (status, code, message = 'Erro.', headers = {}) =>
  json({ error: { code, message } }, { status, headers: { 'Content-Type': 'application/json', ...headers } })

export const noContent = () => new Response(null, { status: 204 })

export const OWNER = { id: 's1', name: 'Brunna Emanuelly', email: 'brunna@clinica.test', role: 'OWNER' }
export const RECEPTION = { id: 's2', name: 'Maria Souza', email: 'maria@clinica.test', role: 'RECEPTION' }

const RECEPTION_PERMISSIONS = [
  'account.self',
  'agenda.view',
  'requests.review',
  'offsite.create',
  'blocks.manage',
  'indicators.view',
  'stock.manage',
]
const OWNER_PERMISSIONS = [...RECEPTION_PERMISSIONS, 'finance.view', 'staff.manage', 'settings.manage', 'audit.view']

export const sessionFor = (staff) => ({
  staff,
  permissions: staff.role === 'OWNER' ? OWNER_PERMISSIONS : RECEPTION_PERMISSIONS,
})

export const loginSummary = (overrides = {}) => ({
  staff: OWNER,
  previousLoginAt: '2026-11-23T21:40:00.000Z',
  failedLoginsSinceLastLogin: 0,
  usedRecoveryCode: false,
  ...overrides,
})

/**
 * Troca o fetch por um que responde por "MÉTODO /caminho" (sem a query). Cada valor é uma
 * função que recebe `{ body, url }` e devolve uma Response (ou uma Promise dela). Rota não
 * declarada falha o teste de forma clara. Devolve o mock e `callsTo(chave)`.
 */
export function stubApi(routes) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const method = options.method ?? 'GET'
    const key = `${method} ${String(url).split('?')[0]}`
    const handler = routes[key]

    if (!handler) {
      throw new Error(`Chamada sem resposta simulada: ${key}`)
    }

    // Corpo de texto é JSON; um Blob (a foto de perfil) chega como veio.
    const body = typeof options.body === 'string' ? JSON.parse(options.body) : (options.body ?? null)

    return handler({ url: String(url), body })
  })
  vi.stubGlobal('fetch', fetchMock)

  return {
    fetchMock,
    callsTo: (key) =>
      fetchMock.mock.calls.filter(([url, options]) => `${options?.method ?? 'GET'} ${String(url).split('?')[0]}` === key),
  }
}
