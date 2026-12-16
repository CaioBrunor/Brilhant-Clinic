import { Navigate } from 'react-router'
import { routes } from '../content/navigation.js'
import { AuthSkeleton } from '../components/ShellSkeleton/ShellSkeleton.jsx'
import { AdminLayout } from '../layouts/AdminLayout.jsx'
import { RequirePermission } from './RequirePermission.jsx'
import { RequireStaff } from './RequireStaff.jsx'
import { RouteError } from './RouteError.jsx'

/*
 * Todas as telas são carregadas sob demanda (divisão por rota). A estrutura:
 *   públicas (Entrar, Primeiro acesso) → RequireStaff (exige sessão) → AdminLayout →
 *   RequirePermission (a permissão da tela) → a tela.
 * Os guardas só poupam navegação inútil: quem protege os dados é a API.
 */
const page = (load, name) => ({
  lazy: async () => ({ Component: (await load())[name] }),
})

// Uma tela da área privada atrás da permissão que a API exige para ela.
const guarded = (permission, path, page) => ({
  element: <RequirePermission permission={permission} />,
  children: [{ path, ...page }],
})

export const routeConfig = [
  {
    ErrorBoundary: RouteError,
    // Enquanto o pacote da tela carrega, a tela nunca fica em branco: Entrar e Primeiro acesso mostram
    // o cartão de vidro com silhuetas; as telas privadas, a própria casca com um esqueleto (abaixo).
    HydrateFallback: AuthSkeleton,
    children: [
      { path: routes.login, ...page(() => import('../pages/Login/LoginPage.jsx'), 'LoginPage') },
      {
        path: routes.firstAccess,
        ...page(() => import('../pages/FirstAccess/FirstAccessPage.jsx'), 'FirstAccessPage'),
      },
      {
        Component: RequireStaff,
        children: [
          // As folhas de impressão ficam FORA da casca do painel (sem trilho, dock nem barra de topo):
          // a tela mostra o que sai no papel.
          {
            element: <RequirePermission permission="anamnesis.view" />,
            children: [
              {
                path: `${routes.anamnesis}/modelos/:id/imprimir`,
                ...page(() => import('../pages/Anamnesis/TemplatePrintPage.jsx'), 'TemplatePrintPage'),
              },
              {
                path: `${routes.anamnesis}/ficha/:id/imprimir`,
                ...page(() => import('../pages/Anamnesis/RecordPrintPage.jsx'), 'RecordPrintPage'),
              },
            ],
          },
          {
            Component: AdminLayout,
            HydrateFallback: AdminLayout,
            children: [
              { index: true, element: <Navigate to={routes.agenda} replace /> },
              {
                path: routes.account,
                ...page(() => import('../pages/Account/AccountPage.jsx'), 'AccountPage'),
              },
              guarded('agenda.view', routes.agenda, page(() => import('../pages/Agenda/AgendaPage.jsx'), 'AgendaPage')),
              guarded('agenda.view', routes.requests, page(() => import('../pages/Requests/RequestsPage.jsx'), 'RequestsPage')),
              guarded(
                'offsite.create',
                routes.newAppointment,
                page(() => import('../pages/NewAppointment/NewAppointmentPage.jsx'), 'NewAppointmentPage'),
              ),
              guarded('blocks.manage', routes.blocks, page(() => import('../pages/Blocks/BlocksPage.jsx'), 'BlocksPage')),
              guarded(
                'indicators.view',
                routes.indicators,
                page(() => import('../pages/Indicators/IndicatorsPage.jsx'), 'IndicatorsPage'),
              ),
              guarded('stock.manage', routes.stock, page(() => import('../pages/Stock/StockPage.jsx'), 'StockPage')),
              guarded('finance.view', routes.sales, page(() => import('../pages/Sales/SalesPage.jsx'), 'SalesPage')),
              guarded('finance.view', routes.finance, page(() => import('../pages/Finance/FinancePage.jsx'), 'FinancePage')),
              guarded('staff.manage', routes.team, page(() => import('../pages/Team/TeamPage.jsx'), 'TeamPage')),
              guarded(
                'anamnesis.templates',
                routes.anamnesis,
                page(() => import('../pages/Anamnesis/AnamnesisPage.jsx'), 'AnamnesisPage'),
              ),
              guarded(
                'anamnesis.templates',
                `${routes.anamnesis}/modelos/novo`,
                page(() => import('../pages/Anamnesis/TemplateEditorPage.jsx'), 'TemplateEditorPage'),
              ),
              guarded(
                'anamnesis.templates',
                `${routes.anamnesis}/modelos/:id`,
                page(() => import('../pages/Anamnesis/TemplateEditorPage.jsx'), 'TemplateEditorPage'),
              ),
              guarded(
                'anamnesis.fill',
                `${routes.anamnesis}/ficha/nova`,
                page(() => import('../pages/Anamnesis/FillPage.jsx'), 'FillPage'),
              ),
              guarded(
                'anamnesis.fill',
                `${routes.anamnesis}/ficha/:id/editar`,
                page(() => import('../pages/Anamnesis/EditRecordPage.jsx'), 'EditRecordPage'),
              ),
              guarded(
                'anamnesis.view',
                `${routes.anamnesis}/ficha/:id`,
                page(() => import('../pages/Anamnesis/ViewPage.jsx'), 'ViewPage'),
              ),
              guarded(
                'settings.manage',
                routes.settings,
                page(() => import('../pages/Settings/SettingsPage.jsx'), 'SettingsPage'),
              ),
              guarded('audit.view', routes.audit, page(() => import('../pages/Audit/AuditPage.jsx'), 'AuditPage')),
              {
                path: '*',
                ...page(() => import('../pages/NotFound/NotFoundPage.jsx'), 'NotFoundPage'),
              },
            ],
          },
        ],
      },
    ],
  },
]
