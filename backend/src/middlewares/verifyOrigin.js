import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

const STATE_CHANGING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Defesa contra CSRF (inclusive login CSRF), somada ao SameSite do cookie.
//
// - allowedOrigin: o unico Origin aceito.
// - allowMissingOrigin: sem Origin, aceita Sec-Fetch-Site same-origin ou none (site). No painel
//   e false: Origin e obrigatorio, sem excecao.
// - rejectCrossSiteFetch: se Sec-Fetch-Site vier e nao for same-origin, recusa mesmo com o Origin
//   certo (painel).
// "Origin: null" nunca bate com a origem permitida e e recusado.
export function createVerifyOrigin({ allowedOrigin, allowMissingOrigin, rejectCrossSiteFetch = false }) {
  return function verifyOriginMiddleware(req, res, next) {
    if (!STATE_CHANGING.has(req.method)) return next();

    const origin = req.get("Origin");
    const fetchSite = req.get("Sec-Fetch-Site");

    let allowed;
    if (origin !== undefined) {
      allowed = origin === allowedOrigin;
    } else {
      allowed = allowMissingOrigin && ["same-origin", "none"].includes(fetchSite);
    }
    if (allowed && rejectCrossSiteFetch && fetchSite !== undefined && fetchSite !== "same-origin") {
      allowed = false;
    }

    if (!allowed) {
      return next(new AppError(403, "FORBIDDEN_ORIGIN", "Origem da requisição não permitida."));
    }
    next();
  };
}

// Site do paciente: Origin = APP_ORIGIN; sem Origin, so same-origin ou none.
export const verifyOrigin = createVerifyOrigin({
  allowedOrigin: env.APP_ORIGIN,
  allowMissingOrigin: true,
});

// Painel da equipe: Origin obrigatorio e igual a ADMIN_ORIGIN.
export const verifyAdminOrigin = createVerifyOrigin({
  allowedOrigin: env.ADMIN_ORIGIN,
  allowMissingOrigin: false,
  rejectCrossSiteFetch: true,
});
