import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/; // 32 bytes em base64url

export function generateSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function isWellFormedSessionToken(value) {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

// No banco fica so o SHA-256 do token (hex, 64 caracteres).
export function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

// Identificador do limite de tentativas: HMAC, e nao SHA-256 puro, porque e-mails
// poderiam ser revertidos por dicionario se o banco vazasse.
export function hashLoginIdentifier(normalizedEmail) {
  return createHmac("sha256", env.AUTH_HMAC_KEY).update(normalizedEmail).digest("hex");
}

// Identificador do limite de pedidos de recuperacao de senha. Usa uma chave derivada da
// AUTH_HMAC_KEY, e nao um prefixo no texto: o e-mail do login chega sem validar de formato
// antes da contagem, e um prefixo poderia ser forjado para cair no contador de outro
// recurso. Com chaves diferentes, os dois identificadores nunca coincidem.
const resetRequestKey = createHmac("sha256", env.AUTH_HMAC_KEY)
  .update("brilhant-clinic:password-reset-request:v1")
  .digest();

export function hashResetRequestIdentifier(normalizedEmail) {
  return createHmac("sha256", resetRequestKey).update(normalizedEmail).digest("hex");
}

// Codigo de 6 digitos, com zeros a esquerda, sorteado de forma criptograficamente segura.
export function generateResetCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

// No banco fica so o HMAC do codigo, amarrado ao usuario: o mesmo codigo em outra conta
// gera outro valor. 1 milhao de codigos seria revertido na hora com um hash simples, por isso
// a chave secreta. A chave e derivada so para este uso, pelo mesmo motivo da de cima: o texto
// "<id>:<codigo>" nao pode coincidir com um "e-mail" forjado no contador do login.
const resetCodeKey = createHmac("sha256", env.AUTH_HMAC_KEY)
  .update("brilhant-clinic:password-reset-code:v1")
  .digest();

export function hashResetCode(userId, code) {
  return createHmac("sha256", resetCodeKey).update(`${userId}:${code}`).digest("hex");
}

// Compara dois hashes em hex em tempo constante. Tamanhos diferentes dao false, sem erro.
export function safeEqualHex(a, b) {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}
