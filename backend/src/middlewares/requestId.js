import { randomUUID } from "node:crypto";

// Sempre gera um id proprio: nunca confia no que o cliente enviar.
export function requestId(req, res, next) {
  res.locals.requestId = randomUUID();
  res.setHeader("X-Request-Id", res.locals.requestId);
  next();
}
