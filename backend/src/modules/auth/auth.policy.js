// Parametros de sessao, de bloqueio e de recuperacao de senha (docs/seguranca-e-privacidade.md,
// secao 2).
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const SESSION_MAX_AGE_MS = 5 * HOUR; // expiracao absoluta (requisito)
export const REMEMBERED_SESSION_MAX_AGE_MS = 30 * DAY; // expiracao absoluta com "lembre de mim"
export const SESSION_IDLE_MS = 1 * HOUR; // inatividade, pacientes (painel admin: 30 min, fase 4)
export const SESSION_TOUCH_INTERVAL_MS = 5 * MINUTE; // frequencia maxima de gravacao de last_seen_at
export const MAX_SESSIONS_PER_USER = 5;

// A sessao lembrada nao tem corte por inatividade: so a expiracao absoluta de 30 dias.
export const sessionMaxAgeMs = (remember) =>
  remember ? REMEMBERED_SESSION_MAX_AGE_MS : SESSION_MAX_AGE_MS;

// Limite de tentativas por identificador: `maxFailures` contam numa janela de `windowMs`;
// passando disso, bloqueia por `lockMs`. A tentativa e contada ANTES de conferir a senha, entao
// so as primeiras `maxFailures` de uma janela chegam a ser conferidas, e o SQL do repository
// grava locked_until quando o contador atinge `maxFailures`.
export const LOGIN_LIMIT = { maxFailures: 5, windowMs: 15 * MINUTE, lockMs: 15 * MINUTE };
// Pedidos de codigo de recuperacao: contam tambem e-mails sem conta (nao revela cadastro).
export const RESET_REQUEST_LIMIT = { maxFailures: 3, windowMs: 1 * HOUR, lockMs: 1 * HOUR };
export const isBlocked = (attempt, limit) => attempt.failures > limit.maxFailures;
// Contadores sem atividade ha mais que isto nao tem mais efeito (nenhuma janela nem bloqueio
// passa de 1 h) e sao apagados pela rotina de limpeza.
export const LOGIN_ATTEMPT_RETENTION_MS = 1 * HOUR;
// Excecao: o contador de falhas do segundo fator da equipe (escopo STAFF_CODE_FAILURES) conta 24 h
// e bloqueia por 24 h; guarda-se 25 h para a rotina de hora em hora nunca apagar a janela nem o
// bloqueio em andamento. Linha com locked_until no futuro nunca e apagada (qualquer escopo).
export const CODE_FAILURES_RETENTION_MS = 25 * HOUR;

export const PASSWORD_MIN_CHARS = 10;
export const PASSWORD_MAX_BYTES = 72; // limite do bcrypt

export const RESET_CODE_TTL_MS = 15 * MINUTE;
export const RESET_CODE_VALIDITY_MINUTES = RESET_CODE_TTL_MS / MINUTE;
export const RESET_CODE_MAX_ATTEMPTS = 5; // erradas, por codigo; na 5a o codigo e apagado

export const MESSAGES = {
  registerReceived: "Cadastro recebido. Entre com seu e-mail e senha.",
  invalidCredentials: "E-mail ou senha incorretos.",
  tooManyAttempts: "Muitas tentativas. Tente novamente mais tarde.",
  unauthenticated: "Não autenticado.",
  passwordResetRequested:
    "Se houver uma conta com este e-mail, enviamos um código de 6 dígitos. Ele vale por 15 minutos.",
  mailUnavailable:
    "A recuperação de senha por e-mail está indisponível no momento. Tente mais tarde ou fale com a clínica.",
  invalidResetCode: "Código inválido ou expirado. Confira o código ou peça um novo.",
  passwordChanged: "Senha alterada. Entre com a nova senha.",
  passwordSimilar: "A senha não pode ser igual ao nome, ao e-mail ou ao telefone.",
};
