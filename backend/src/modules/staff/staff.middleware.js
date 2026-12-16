import { AppError } from "../../utils/errors.js";
import { clearStaffSessionCookie, readStaffToken } from "./staff.cookie.js";
import { MESSAGES } from "./staff.policy.js";
import { hasPermission } from "./staff.permissions.js";

// Protege rotas do painel. Define req.staff = { id, name, email, role, permissions } (`permissions`
// e um Set com a lista efetiva) e req.staffSession = { tokenHash }. A pessoa e as liberacoes dela sao
// relidas do banco a cada requisicao (service.authenticate): perfil, permissoes e estado nunca vem
// da sessao nem do corpo. `{ touch: false }` nao renova a sessao (so o contador
// de pendencias, para a consulta automatica nao manter a sessao viva para sempre).
export function createRequireStaff(authenticate) {
  return function requireStaff({ touch = true } = {}) {
    return async function requireStaffMiddleware(req, res, next) {
      const token = readStaffToken(req);
      const session = await authenticate(token, { touch });

      if (!session) {
        if (token !== undefined) clearStaffSessionCookie(res);
        return next(new AppError(401, "UNAUTHENTICATED", MESSAGES.unauthenticated));
      }

      req.staff = session.staff;
      req.staffSession = { tokenHash: session.tokenHash };
      next();
    };
  };
}

// Cada rota declara UMA permissao, conferida ANTES de validar a entrada (para a recepcao nao
// sondar regras de rotas que nao pode usar). Falta de permissao: 403, sem nenhum dado.
export function requirePermission(permission) {
  return function requirePermissionMiddleware(req, res, next) {
    if (!hasPermission(req.staff, permission)) {
      return next(new AppError(403, "FORBIDDEN", MESSAGES.forbidden));
    }
    next();
  };
}
