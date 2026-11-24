import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

const STATE_CHANGING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Defesa contra CSRF (inclusive login CSRF), somada a SameSite=Lax:
// o Origin precisa ser o do frontend; sem Origin, so passa same-origin ou none.
export function verifyOrigin(req, res, next) {
  if (!STATE_CHANGING.has(req.method)) return next();

  const origin = req.get("Origin");
  const allowed =
    origin !== undefined
      ? origin === env.APP_ORIGIN
      : ["same-origin", "none"].includes(req.get("Sec-Fetch-Site"));

  if (!allowed) {
    return next(new AppError(403, "FORBIDDEN_ORIGIN", "Origem da requisição não permitida."));
  }
  next();
}
