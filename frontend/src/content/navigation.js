/* Rotas e âncoras usadas no cabeçalho, no menu móvel e no rodapé. */
export const routes = {
  home: '/',
  scheduling: '/agendar',
  login: '/entrar',
  register: '/cadastro',
  forgotPassword: '/recuperar-senha',
  account: '/minha-conta',
  history: '/minha-conta/historico',
  profile: '/minha-conta/perfil',
  clinicInfo: '/minha-conta/clinica',
}

/* O comparador de antes e depois fica dentro da seção Sobre (#sobre). */
export const sectionLinks = [
  { id: 'inicio', label: 'Início' },
  { id: 'sobre', label: 'Sobre' },
  { id: 'procedimentos', label: 'Procedimentos' },
  { id: 'contato', label: 'Contato' },
].map((section) => ({ ...section, to: `${routes.home}#${section.id}` }))

/* Item do menu de tela cheia que depende da sessão: Entrar (anônimo) ou Minha conta (logado). */
export const accountLinks = {
  anonymous: { label: 'Entrar', to: routes.login },
  authenticated: { label: 'Minha conta', to: routes.account },
}
