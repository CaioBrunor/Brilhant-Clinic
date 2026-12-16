// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
// A fonte única do mapa permissão -> perfil: o teste lê o arquivo do servidor (só constantes, sem banco
// nem rede) para conferir que o painel não gateia nenhuma tela com uma permissão que o servidor não
// conhece ou que dá à recepção.
import {
  ALL_PERMISSIONS,
  DEFAULT_RECEPTION_GRANTS,
  GRANTABLE_PERMISSIONS,
  OWNER_PERMISSIONS,
  effectivePermissions,
} from '../../../backend/src/modules/staff/staff.permissions.js'
import { accountDestination, destinations, routes } from '../content/navigation.js'
import { StaffAuthProvider } from '../contexts/StaffAuthContext.jsx'
import { stubViewport } from '../test/agenda.jsx'
import { json, OWNER, RECEPTION, stubApi } from '../test/api.js'
import { RequirePermission } from './RequirePermission.jsx'
import { routeConfig } from './routeConfig.jsx'

vi.mock('../utils/navigation.js', async (importOriginal) => ({
  ...(await importOriginal()),
  replaceLocation: vi.fn(),
}))

// As telas carregam sob demanda: o primeiro `findBy` pagava a transformação do módulo e estourava com a máquina
// ocupada. Aqui elas são carregadas antes, uma vez (como em routes.test.jsx).
beforeAll(async () => {
  await Promise.all([
    import('../pages/Finance/FinancePage.jsx'),
    import('../pages/Sales/SalesPage.jsx'),
    import('../pages/Team/TeamPage.jsx'),
    import('../pages/Settings/SettingsPage.jsx'),
    import('../pages/Audit/AuditPage.jsx'),
    import('../pages/Forbidden/ForbiddenPage.jsx'),
  ])
}, 30_000)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// Seções 9.1 e 17.2 de docs/painel-administrativo.md: quem abre cada tela. As telas de dinheiro, equipe,
// auditoria, configurações e os modelos de anamnese são só da proprietária (nunca liberáveis); as fichas da
// anamnese e a impressão dependem da liberação da proprietária para cada pessoa da recepção.
const BOTH = 'BOTH' // a recepção tem de fábrica
const GRANTED = 'GRANTED' // a recepção só com a liberação da proprietária
const OWNER_ONLY = 'OWNER_ONLY'
const anamnesis = (path) => `${routes.anamnesis}${path}`
const SPEC = {
  [routes.agenda]: BOTH,
  [routes.requests]: BOTH,
  [routes.newAppointment]: BOTH,
  [routes.blocks]: BOTH,
  [routes.indicators]: BOTH,
  [routes.stock]: BOTH,
  [routes.finance]: OWNER_ONLY,
  [routes.sales]: OWNER_ONLY,
  [routes.team]: OWNER_ONLY,
  [routes.settings]: OWNER_ONLY,
  [routes.audit]: OWNER_ONLY,
  [routes.anamnesis]: OWNER_ONLY,
  [anamnesis('/modelos/novo')]: OWNER_ONLY,
  [anamnesis('/modelos/:id')]: OWNER_ONLY,
  [anamnesis('/modelos/:id/imprimir')]: GRANTED,
  [anamnesis('/ficha/nova')]: GRANTED,
  [anamnesis('/ficha/:id/editar')]: GRANTED,
  [anamnesis('/ficha/:id')]: GRANTED,
  [anamnesis('/ficha/:id/imprimir')]: GRANTED,
}
const concretePath = (path) => path.replace(':id', 'x1')

// Quem pode ter a permissão, pelo catálogo do servidor: a proprietária (conjunto fixo) e a recepção de
// fábrica (as de sempre mais as seis padrão) ou liberada (as oito liberáveis).
const OWNER_HAS = new Set(OWNER_PERMISSIONS)
const RECEPTION_DEFAULT = new Set(effectivePermissions({ role: 'RECEPTION', grants: DEFAULT_RECEPTION_GRANTS }))
const kindOf = (permission) => {
  if (RECEPTION_DEFAULT.has(permission)) {
    return BOTH
  }

  return GRANTABLE_PERMISSIONS.includes(permission) ? GRANTED : OWNER_HAS.has(permission) ? OWNER_ONLY : null
}

// Percorre o roteador e junta cada tela com a permissão do guarda que a envolve.
function guardedRoutes(nodes, found = []) {
  for (const node of nodes) {
    if (node.element?.type === RequirePermission) {
      for (const child of node.children ?? []) {
        found.push({ path: child.path, permission: node.element.props.permission })
      }
    }

    if (node.children) {
      guardedRoutes(node.children, found)
    }
  }

  return found
}

const guarded = guardedRoutes(routeConfig)

describe('tabela de rotas do painel contra o mapa de permissões do servidor', () => {
  it('encontra todas as telas guardadas (o teste não passa por estar vazio)', () => {
    expect(guarded.map(({ path }) => path).sort()).toEqual(Object.keys(SPEC).sort())
  })

  it.each(Object.entries(SPEC))('%s: o guarda usa uma permissão que o servidor conhece e que dá o acesso previsto', (path, expectedKind) => {
    const { permission } = guarded.find((route) => route.path === path)

    expect(ALL_PERMISSIONS).toContain(permission)
    expect(kindOf(permission)).toBe(expectedKind)
  })

  it.each(Object.entries(SPEC))('%s: o item do menu, se há, pede a mesma permissão que o guarda da rota', (path) => {
    const destination = destinations.find(({ to }) => to === path)
    const route = guarded.find((item) => item.path === path)

    // Só a lista das anamneses tem item de menu; fichas e impressão se abrem pela folha da consulta.
    expect(destination ? destination.permission : route.permission).toBe(route.permission)
  })

  it('só o destino da lista de modelos entra no menu (a recepção chega às fichas pela folha da consulta)', () => {
    expect(destinations.filter(({ to }) => to.startsWith(routes.anamnesis)).map(({ id, permission }) => [id, permission])).toEqual([
      ['anamnesis', 'anamnesis.templates'],
    ])
  })

  it('Minha conta é de todos os perfis (account.self)', () => {
    expect(accountDestination.permission).toBe('account.self')
    expect(kindOf('account.self')).toBe(BOTH)
  })

  it('a recepção nunca recebe, do servidor, uma permissão de dinheiro, de equipe, de auditoria, de configurações ou de modelos', () => {
    const forbidden = [
      'finance.view',
      'finance.manage',
      'staff.manage',
      'audit.view',
      'settings.manage',
      'outcome.reopen',
      'appointments.cancel',
      'anamnesis.templates',
    ]
    const everythingGranted = effectivePermissions({ role: 'RECEPTION', grants: [...ALL_PERMISSIONS] })

    for (const permission of forbidden) {
      expect(everythingGranted, permission).not.toContain(permission)
    }
  })
})

describe('recepção, com a lista de permissões que o servidor de fato entrega', () => {
  const ME = 'GET /api/admin/auth/me'
  const COUNT = 'GET /api/admin/appointments/pending-count'

  function renderAs(staff, path) {
    stubViewport({ desktop: true })
    const api = stubApi({
      [ME]: () => json({ data: { staff, permissions: effectivePermissions({ role: staff.role, grants: DEFAULT_RECEPTION_GRANTS }) } }),
      [COUNT]: () => json({ data: { requested: 0, pendingApproval: 0, awaitingOutcome: 0 } }),
    })
    const router = createMemoryRouter(routeConfig, { initialEntries: [path] })
    render(
      <StaffAuthProvider>
        <RouterProvider router={router} />
      </StaffAuthProvider>,
    )

    return api
  }

  it.each(Object.entries(SPEC).filter(([, kind]) => kind !== BOTH).map(([path]) => path))(
    '%s: "Sem permissão" e nada além da sessão e do contador é pedido à API',
    async (path) => {
      const api = renderAs(RECEPTION, concretePath(path))

      expect(await screen.findByRole('heading', { level: 1, name: 'Você não tem acesso a esta página' })).toBeTruthy()
      const requested = api.fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => !url.endsWith('/pending-count'))
      expect(requested).toEqual(['/api/admin/auth/me'])
    },
  )

  it('a proprietária, com a lista do servidor, abre uma tela só dela (Auditoria) em vez de "Sem permissão"', async () => {
    const api = renderAs(OWNER, routes.audit)

    // A tela de Auditoria pede a lista dela (sem resposta simulada aqui, vira o erro da tela); o que importa é que abre.
    expect(await screen.findByRole('heading', { level: 1, name: 'Auditoria' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Você não tem acesso a esta página' })).toBeNull()
    expect(api.fetchMock).toHaveBeenCalled()
  })
})
