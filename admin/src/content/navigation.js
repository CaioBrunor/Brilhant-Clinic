/*
 * Rotas e destinos de navegação do painel (docs/painel-administrativo.md, seção 9.1).
 * `permission` é a permissão que a rota exige; a lista de permissões da pessoa vem do
 * GET /api/admin/auth/me. Esconder um item só poupa confusão: quem protege é a API.
 */
export const routes = {
  home: '/',
  login: '/entrar',
  firstAccess: '/primeiro-acesso',
  agenda: '/agenda',
  requests: '/pedidos',
  newAppointment: '/consultas/nova',
  blocks: '/bloqueios',
  indicators: '/indicadores',
  stock: '/estoque',
  sales: '/vendas',
  finance: '/financeiro',
  team: '/equipe',
  settings: '/configuracoes',
  audit: '/auditoria',
  account: '/conta',
}

/*
 * `group`: os dois blocos do trilho (o segundo é só da proprietária, na prática).
 * `tab`: rótulo do atalho no dock e na barra do celular, onde há espaço para uma palavra curta
 * ("Indicadores" não cabe, por isso "Números"). Sem `tab`, o destino só está no trilho e em "Mais".
 */
export const destinations = [
  { id: 'agenda', label: 'Agenda', to: routes.agenda, permission: 'agenda.view', group: 1, tab: 'Agenda' },
  { id: 'requests', label: 'Pedidos', to: routes.requests, permission: 'agenda.view', group: 1, tab: 'Pedidos' },
  {
    id: 'newAppointment',
    label: 'Nova consulta',
    to: routes.newAppointment,
    permission: 'offsite.create',
    group: 1,
    tab: 'Nova',
  },
  { id: 'blocks', label: 'Bloqueios', to: routes.blocks, permission: 'blocks.manage', group: 1 },
  {
    id: 'indicators',
    label: 'Indicadores',
    to: routes.indicators,
    permission: 'indicators.view',
    group: 1,
    tab: 'Números',
  },
  { id: 'stock', label: 'Estoque', to: routes.stock, permission: 'stock.manage', group: 1 },
  { id: 'sales', label: 'Vendas', to: routes.sales, permission: 'finance.view', group: 2 },
  { id: 'finance', label: 'Financeiro', to: routes.finance, permission: 'finance.view', group: 2 },
  { id: 'team', label: 'Equipe', to: routes.team, permission: 'staff.manage', group: 2 },
  {
    id: 'settings',
    label: 'Configurações',
    to: routes.settings,
    permission: 'settings.manage',
    group: 2,
  },
  { id: 'audit', label: 'Auditoria', to: routes.audit, permission: 'audit.view', group: 2 },
]

export const accountDestination = {
  id: 'account',
  label: 'Minha conta',
  to: routes.account,
  permission: 'account.self',
}

export const navigationContent = {
  // Duas `nav` na mesma tela precisam de nomes diferentes: o trilho é "Principal", o dock e a barra do celular, "Atalhos".
  main: 'Principal',
  shortcuts: 'Atalhos',
  more: 'Mais',
  // Texto oculto depois de "Mais": o nome acessível continua contendo o rótulo visível.
  moreCurrent: (label) => `, inclui a página atual: ${label}`,
  signOut: 'Sair',
  signingOut: 'Saindo',
}
