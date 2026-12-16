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
  // Painel da equipe (fase 4). adminApi: geral, por IP. adminLogin: so falhas, por IP. adminSetup:
  // primeiro acesso, por IP. adminWrite: toda rota que altera estado, por pessoa da equipe.
  // adminApi e folgado (1000 por 15 min) porque a equipe divide o IP da clinica: cada tela faz 4 a 5
  // chamadas e o contador de pedidos consulta a cada 60 s, entao 2 ou 3 pessoas passavam de 300 e o
  // painel inteiro caia com 429. O abuso e segurado pelos limites especificos abaixo e pelos
  // bloqueios no banco; este so corta enxurrada (cerca de 1 requisicao por segundo).
  adminApi: { windowMs: 15 * MINUTE, limit: 1000 },
  adminLogin: { windowMs: 15 * MINUTE, limit: 10 },
  adminSetup: { windowMs: 15 * MINUTE, limit: 10 },
  adminWrite: { windowMs: 60 * MINUTE, limit: 120 },
  // Consulta registrada por fora: so a recepcao, 10 registros por hora por pessoa (D23).
  offsiteCreate: { windowMs: 60 * MINUTE, limit: 10 },
  // Anamnese (dado de saude), por pessoa da equipe: ler o conteudo de uma ficha (60 por hora, contra
  // copia em massa por uma conta comprometida) e listar as fichas de uma consulta (so metadados, mais
  // folgado). A escrita usa adminWrite.
  anamnesisRead: { windowMs: 60 * MINUTE, limit: 60 },
  anamnesisList: { windowMs: 60 * MINUTE, limit: 600 },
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
    adminApi: { ...DEFAULT_LIMITS.adminApi, ...overrides.adminApi },
    adminLogin: { ...DEFAULT_LIMITS.adminLogin, ...overrides.adminLogin },
    adminSetup: { ...DEFAULT_LIMITS.adminSetup, ...overrides.adminSetup },
    adminWrite: { ...DEFAULT_LIMITS.adminWrite, ...overrides.adminWrite },
    offsiteCreate: { ...DEFAULT_LIMITS.offsiteCreate, ...overrides.offsiteCreate },
    anamnesisRead: { ...DEFAULT_LIMITS.anamnesisRead, ...overrides.anamnesisRead },
    anamnesisList: { ...DEFAULT_LIMITS.anamnesisList, ...overrides.anamnesisList },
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
    adminApi: build(limits.adminApi),
    // Conta so as falhas (401/429): login aceito e descontado.
    adminLogin: build(limits.adminLogin, { skipSuccessfulRequests: true }),
    adminSetup: build(limits.adminSetup),
    // Depois do requireStaff: a chave e o id da pessoa da equipe.
    adminWrite: build(limits.adminWrite, { keyGenerator: (req) => req.staff.id }),
    // Conta so os registros que deram certo (a recusa por conflito nao gasta a cota) e so vale para
    // a recepcao; a proprietaria nao tem esse limite.
    offsiteCreate: build(limits.offsiteCreate, {
      keyGenerator: (req) => req.staff.id,
      skip: (req) => req.staff.role !== "RECEPTION",
      skipFailedRequests: true,
    }),
    // Depois do requireStaff: a chave e o id da pessoa da equipe (nunca o IP: a equipe divide o da clinica).
    anamnesisRead: build(limits.anamnesisRead, { keyGenerator: (req) => req.staff.id }),
    anamnesisList: build(limits.anamnesisList, { keyGenerator: (req) => req.staff.id }),
  };
}
