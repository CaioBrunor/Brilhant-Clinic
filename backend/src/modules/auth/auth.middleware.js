import { AppError } from "../../utils/errors.js";
import { clearSessionCookie, readSessionToken } from "./auth.cookie.js";
import { MESSAGES } from "./auth.policy.js";
import { authenticate } from "./auth.service.js";

// Protege rotas privadas. Define req.auth = { user: { id, name, email, phone } }.
// Autorizacao por recurso (dono do dado) continua sendo checada em cada rota/service.
export async function requireAuth(req, res, next) {
  const token = readSessionToken(req);
  const user = await authenticate(token);

  if (!user) {
    if (token !== undefined) clearSessionCookie(res);
    return next(new AppError(401, "UNAUTHENTICATED", MESSAGES.unauthenticated));
  }

  req.auth = { user };
  next();
}
