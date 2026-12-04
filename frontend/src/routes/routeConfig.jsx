import { RequireAuth } from '../components/RequireAuth/RequireAuth.jsx'
import { routes } from '../content/navigation.js'
import { SiteLayout } from '../layouts/SiteLayout.jsx'
import { LandingPage } from '../pages/Landing/LandingPage.jsx'
import { RouteError } from './RouteError.jsx'

/*
 * A página inicial entra no pacote principal, porque é a porta de entrada
 * do site. As demais rotas são carregadas sob demanda (divisão por rota).
 */
export const routeConfig = [
  {
    path: routes.home,
    Component: SiteLayout,
    ErrorBoundary: RouteError,
    // Nada é exibido no instante em que uma rota sob demanda ainda carrega.
    HydrateFallback: () => null,
    children: [
      { index: true, Component: LandingPage },
      {
        path: routes.login,
        lazy: async () => {
          const { LoginPage } = await import('../pages/Login/LoginPage.jsx')
          return { Component: LoginPage }
        },
      },
      {
        path: routes.register,
        lazy: async () => {
          const { RegisterPage } = await import('../pages/Register/RegisterPage.jsx')
          return { Component: RegisterPage }
        },
      },
      {
        path: routes.forgotPassword,
        lazy: async () => {
          const { ForgotPasswordPage } = await import(
            '../pages/ForgotPassword/ForgotPasswordPage.jsx'
          )
          return { Component: ForgotPasswordPage }
        },
      },
      {
        // Área do paciente: tudo o que ficar dentro de RequireAuth exige sessão.
        Component: RequireAuth,
        children: [
          {
            lazy: async () => {
              const { PatientLayout } = await import('../layouts/PatientLayout.jsx')
              return { Component: PatientLayout }
            },
            children: [
              {
                path: routes.scheduling,
                lazy: async () => {
                  const { SchedulingPage } = await import('../pages/Scheduling/SchedulingPage.jsx')
                  return { Component: SchedulingPage }
                },
              },
              {
                path: routes.account,
                lazy: async () => {
                  const { AgendaPage } = await import('../pages/Agenda/AgendaPage.jsx')
                  return { Component: AgendaPage }
                },
              },
              {
                path: routes.history,
                lazy: async () => {
                  const { HistoryPage } = await import('../pages/History/HistoryPage.jsx')
                  return { Component: HistoryPage }
                },
              },
              {
                path: routes.profile,
                lazy: async () => {
                  const { ProfilePage } = await import('../pages/Profile/ProfilePage.jsx')
                  return { Component: ProfilePage }
                },
              },
              {
                path: routes.clinicInfo,
                lazy: async () => {
                  const { ClinicInfoPage } = await import('../pages/ClinicInfo/ClinicInfoPage.jsx')
                  return { Component: ClinicInfoPage }
                },
              },
            ],
          },
        ],
      },
      {
        path: routes.procedurePattern,
        lazy: async () => {
          const { ProcedurePage } = await import('../pages/Procedure/ProcedurePage.jsx')
          return { Component: ProcedurePage }
        },
      },
      {
        path: '*',
        lazy: async () => {
          const { NotFoundPage } = await import('../pages/NotFound/NotFoundPage.jsx')
          return { Component: NotFoundPage }
        },
      },
    ],
  },
]
