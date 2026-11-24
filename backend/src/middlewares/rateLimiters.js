import { rateLimit } from "express-rate-limit";
import { AppError } from "../utils/errors.js";

const MINUTE = 60 * 1000;

// Valores folgados por causa do CGNAT das operadoras moveis (muitos pacientes por IP).
// O contador fica em memoria e zera ao reiniciar; o bloqueio por identificador (banco) persiste.
export const DEFAULT_LIMITS = {
  api: { windowMs: 15 * MINUTE, limit: 300 },
  login: { windowMs: 15 * MINUTE, limit: 20 },
  register: { windowMs: 60 * MINUTE, limit: 10 },
  // Criar e cancelar agendamentos: por IP (folgado, muitos pacientes por IP) e por usuario
  // (contas gratis e e-mail nao verificado).
  booking: { windowMs: 60 * MINUTE, limit: 60 },
  bookingUser: { windowMs: 60 * MINUTE, limit: 10 },
  // Recuperacao de senha: pedir o codigo (envia e-mail) e confirma-lo (tenta adivinhar). O limite
  // por e-mail fica no banco (auth.policy.js: RESET_REQUEST_LIMIT).
  passwordResetRequest: { windowMs: 60 * MINUTE, limit: 10 },
  passwordResetConfirm: { windowMs: 15 * MINUTE, limit: 20 },
};

const MESSAGE = "Muitas tentativas. Tente novamente mais tarde.";

function build({ windowMs, limit }, extra = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (req, res, next, options) => {
      const resetTime = req.rateLimit?.resetTime;
      const retryAfter = resetTime
        ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
        : Math.ceil(options.windowMs / 1000);
      next(
        new AppError(429, "TOO_MANY_REQUESTS", MESSAGE, {
          headers: { "Retry-After": String(retryAfter) },
        }),
      );
    },
    ...extra,
  });
}

export function createRateLimiters(overrides = {}) {
  const limits = {
    api: { ...DEFAULT_LIMITS.api, ...overrides.api },
    login: { ...DEFAULT_LIMITS.login, ...overrides.login },
    register: { ...DEFAULT_LIMITS.register, ...overrides.register },
    booking: { ...DEFAULT_LIMITS.booking, ...overrides.booking },
    bookingUser: { ...DEFAULT_LIMITS.bookingUser, ...overrides.bookingUser },
    passwordResetRequest: {
      ...DEFAULT_LIMITS.passwordResetRequest,
      ...overrides.passwordResetRequest,
    },
    passwordResetConfirm: {
      ...DEFAULT_LIMITS.passwordResetConfirm,
      ...overrides.passwordResetConfirm,
    },
  };
  return {
    api: build(limits.api),
    // Conta so as falhas (401/429): respostas de sucesso sao descontadas.
    login: build(limits.login, { skipSuccessfulRequests: true }),
    register: build(limits.register),
    booking: build(limits.booking),
    // Depois do requireAuth: a chave e o id do usuario.
    bookingUser: build(limits.bookingUser, { keyGenerator: (req) => req.auth.user.id }),
    passwordResetRequest: build(limits.passwordResetRequest),
    passwordResetConfirm: build(limits.passwordResetConfirm),
  };
}
