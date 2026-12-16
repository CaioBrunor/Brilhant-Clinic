// Catalogo de permissoes do painel, num arquivo so (docs/painel-administrativo.md, secoes 3.3 e
// 17.2). Cada rota do painel declara UMA permissao (requirePermission), conferida no servidor antes
// de validar a entrada. O painel recebe a lista efetiva (GET /auth/me) so para esconder telas e
// botoes: esconder um botao nunca e o controle de acesso.
//
// Modelo: a proprietaria tem um conjunto FIXO no codigo. A recepcao tem as permissoes de sempre mais
// as que a proprietaria liberou para aquela pessoa (tabela staff_permission_grants, em lista de
// permissao: o que nao esta la esta negado). A tabela e relida a cada requisicao, junto com a sessao.

// Da proprietaria: todas as da secao 3.3, mais as tres da anamnese. Sem `offsite.withdraw` (o
// registro dela ja nasce confirmado) e sem tabela: ela nunca le as liberacoes.
export const OWNER_PERMISSIONS = Object.freeze([
  "account.self", // entrar, sair, trocar a propria senha, novos codigos, encerrar outras sessoes
  "agenda.view",
  "requests.review", // confirmar ou recusar pedido do site
  "offsite.create", // registrar consulta feita por fora
  "offsite.outsideHours",
  "offsite.review", // aprovar ou reprovar registro da recepcao
  "outcome.mark", // compareceu / faltou
  "outcome.reopen",
  "appointments.cancel",
  "blocks.manage",
  "finance.manage",
  "finance.view",
  "indicators.view", // indicadores sem dinheiro
  "stock.manage",
  "staff.manage",
  "audit.view",
  "settings.manage",
  "anamnesis.view", // ler fichas (dado de saude) e imprimir em branco
  "anamnesis.fill", // criar e editar fichas (exige `anamnesis.view`)
  "anamnesis.templates", // criar, editar, ocultar e revisar modelos
]);

// Da recepcao, sempre (nao se liberam nem se tiram). A agenda dela vale so na janela de 60 dias
// atras a 180 a frente (D23), conferida no service.
export const RECEPTION_ALWAYS = Object.freeze(["account.self", "agenda.view"]);

// As 8 que a proprietaria pode ligar ou desligar por pessoa. `offsite.create` traz junto
// `offsite.withdraw` (retirar o proprio registro pendente); `anamnesis.fill` so vale com `anamnesis.view`.
export const GRANTABLE_PERMISSIONS = Object.freeze([
  "requests.review",
  "offsite.create",
  "outcome.mark",
  "blocks.manage",
  "stock.manage",
  "indicators.view",
  "anamnesis.view",
  "anamnesis.fill",
]);

// O que uma recepcao nova recebe (convite e script): o que a recepcao ja podia antes das liberacoes.
export const DEFAULT_RECEPTION_GRANTS = Object.freeze([
  "requests.review",
  "offsite.create",
  "outcome.mark",
  "blocks.manage",
  "stock.manage",
  "indicators.view",
]);

// So da proprietaria, nunca liberaveis. `offsite.withdraw` nao se libera sozinha: vem com `offsite.create`.
export const NEVER_GRANTABLE_PERMISSIONS = Object.freeze([
  "finance.view",
  "finance.manage",
  "staff.manage",
  "audit.view",
  "settings.manage",
  "offsite.review",
  "offsite.outsideHours",
  "outcome.reopen",
  "appointments.cancel",
  "anamnesis.templates",
  "offsite.withdraw",
]);

// Toda permissao que existe. `hasPermission` nega o que nao esta aqui.
export const ALL_PERMISSIONS = Object.freeze(
  [...new Set([...OWNER_PERMISSIONS, "offsite.withdraw"])].sort(),
);

const KNOWN = new Set(ALL_PERMISSIONS);
const GRANTABLE = new Set(GRANTABLE_PERMISSIONS);

// Lista efetiva (ordenada, sem repeticao) de uma pessoa. Pura: `grants` e a lista de permissoes que
// a tabela devolveu para a pessoa (so a recepcao a usa). Regras:
//  - proprietaria: conjunto fixo; ignora `grants`;
//  - recepcao: as de sempre + as liberaveis presentes em `grants`; linha fora das liberaveis
//    (inserida a mao no banco, por exemplo `finance.view`) e IGNORADA;
//  - `offsite.withdraw` liga junto com `offsite.create`;
//  - `anamnesis.fill` e DESCARTADA quando falta `anamnesis.view`;
//  - perfil desconhecido: nada.
export function effectivePermissions({ role, grants = [] }) {
  if (role === "OWNER") return [...OWNER_PERMISSIONS].sort();
  if (role !== "RECEPTION") return [];

  const granted = new Set(Array.isArray(grants) ? grants.filter((id) => GRANTABLE.has(id)) : []);
  if (!granted.has("anamnesis.view")) granted.delete("anamnesis.fill");

  const effective = new Set([...RECEPTION_ALWAYS, ...granted]);
  if (effective.has("offsite.create")) effective.add("offsite.withdraw");
  return [...effective].sort();
}

// `staff` e o req.staff montado por requireStaff: `permissions` e um Set com a lista efetiva, relida
// do banco na requisicao. Permissao desconhecida, pessoa sem Set ou sem permissao: falso.
export function hasPermission(staff, permission) {
  return KNOWN.has(permission) && staff?.permissions instanceof Set && staff.permissions.has(permission);
}

// As liberaveis que estao LIGADAS para a pessoa (a base do "5 de 8" e da folha de permissoes), em
// ordem alfabetica. Parte da efetiva: `anamnesis.fill` sem `anamnesis.view` nao conta, e
// `offsite.withdraw` (derivada) nunca aparece.
export function grantedPermissionsOf(grants) {
  return effectivePermissions({ role: "RECEPTION", grants }).filter((id) => GRANTABLE.has(id));
}
