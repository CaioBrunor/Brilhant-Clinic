import { LOGIN_LIMIT } from "../auth/auth.policy.js";

// Parametros do acesso da equipe ao painel (docs/painel-administrativo.md, secoes 8.10, 11.1 e
// 11.2).
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const STAFF_SESSION_MAX_AGE_MS = 4 * HOUR; // expiracao absoluta
export const STAFF_SESSION_IDLE_MS = 30 * MINUTE; // sem uso
export const STAFF_SESSION_TOUCH_INTERVAL_MS = 5 * MINUTE; // frequencia maxima de last_seen_at
export const MAX_STAFF_SESSIONS = 3;

// Login: 5 falhas em 15 min bloqueiam o e-mail por 15 min (conta a tentativa ANTES de conferir).
export const STAFF_LOGIN_LIMIT = LOGIN_LIMIT;
// Segundo fator errado COM a senha certa: 10 falhas em 24 h bloqueiam a conta por 24 h. Conta
// DEPOIS de conferir, nao zera no sucesso, e so a redefinicao de acesso desbloqueia antes do prazo.
export const STAFF_CODE_FAILURES_LIMIT = { maxFailures: 10, windowMs: 24 * HOUR, lockMs: 24 * HOUR };
// Reautenticacao (troca de senha, novos codigos, encerrar sessoes): 5 falhas em 15 min.
export const STAFF_REAUTH_LIMIT = { maxFailures: 5, windowMs: 15 * MINUTE, lockMs: 15 * MINUTE };

export const SETUP_TOKEN_TTL_MS = 12 * HOUR; // D22
export const RECOVERY_CODE_COUNT = 10;
export const TOTP_ISSUER = "Painel Brilhant Clinic"; // D9

export const MESSAGES = {
  invalidCredentials: "E-mail, senha ou código incorretos.",
  tooManyAttempts: "Muitas tentativas. Tente novamente mais tarde.",
  unauthenticated: "Não autenticado.",
  forbidden: "Sem permissão para esta ação.",
  reauthFailed: "Senha ou código incorretos.",
  invalidSetupToken: "Link de primeiro acesso inválido ou vencido. Peça um novo à proprietária.",
  invalidTotpCode: "Código incorreto. Confira o app autenticador e tente de novo.",
  passwordSimilar: "A senha não pode ser igual ao nome ou ao e-mail.",
};
