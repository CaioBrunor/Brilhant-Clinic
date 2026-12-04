// Mapa permissao -> perfis, num arquivo so (docs/painel-administrativo.md, secao 3.3). Cada rota do
// painel declara UMA permissao (requirePermission), conferida no servidor antes de validar a
// entrada. O painel recebe a lista do perfil (GET /auth/me) so para esconder botoes: esconder um
// botao nunca e o controle de acesso.
const OWNER = "OWNER";
const RECEPTION = "RECEPTION";
const BOTH = [OWNER, RECEPTION];

export const PERMISSION_ROLES = Object.freeze({
  "account.self": BOTH, // entrar, sair, trocar a propria senha, novos codigos, encerrar outras sessoes
  "agenda.view": BOTH, // a recepcao so na janela de 60 dias atras a 180 a frente (D23)
  "requests.review": BOTH, // confirmar ou recusar pedido do site
  "offsite.create": BOTH, // registrar consulta feita por fora (a recepcao nasce pendente)
  "offsite.outsideHours": [OWNER],
  "offsite.review": [OWNER], // aprovar ou reprovar registro da recepcao
  "offsite.withdraw": [RECEPTION], // retirar o proprio registro pendente
  "outcome.mark": BOTH, // compareceu / faltou
  "outcome.reopen": [OWNER],
  "appointments.cancel": [OWNER],
  "blocks.manage": BOTH,
  "finance.manage": [OWNER],
  "finance.view": [OWNER],
  "indicators.view": BOTH, // indicadores sem dinheiro
  "stock.manage": BOTH,
  "staff.manage": [OWNER],
  "audit.view": [OWNER],
  "settings.manage": [OWNER],
});

export function hasPermission(role, permission) {
  return PERMISSION_ROLES[permission]?.includes(role) === true;
}

export function permissionsFor(role) {
  return Object.keys(PERMISSION_ROLES)
    .filter((permission) => hasPermission(role, permission))
    .sort();
}
