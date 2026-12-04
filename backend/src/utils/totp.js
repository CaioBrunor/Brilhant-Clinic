import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// TOTP (RFC 6238) sobre HOTP (RFC 4226): HMAC-SHA1, 6 digitos, passo de 30 s. Funcoes puras, sem
// dependencia e sem acesso ao ambiente: o segredo e o relogio entram como argumento.

export const TOTP_STEP_SECONDS = 30;
export const TOTP_DIGITS = 6;
const TOTP_SECRET_BYTES = 20;
const CODE_PATTERN = /^\d{6}$/;
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret() {
  return randomBytes(TOTP_SECRET_BYTES);
}

// RFC 4648, sem preenchimento ("=").
export function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(text) {
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of text) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) throw new Error("Caractere fora do alfabeto base32.");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

// RFC 4226, secao 5.3 (truncamento dinamico). `counter` e um inteiro nao negativo.
export function hotp(secret, counter, digits = TOTP_DIGITS) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", secret).update(message).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = hmac.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** digits).padStart(digits, "0");
}

export const stepOf = (date) => Math.floor(date.getTime() / 1000 / TOTP_STEP_SECONDS);

export const totpCode = (secret, step) => hotp(secret, step, TOTP_DIGITS);

// Confere o codigo digitado contra o passo atual e os vizinhos (+-1, relogios um pouco
// diferentes). Devolve { valid, step }, com o passo que casou.
//
// - O texto precisa ser exatamente 6 digitos ASCII antes de qualquer comparacao.
// - Os TRES candidatos sao sempre calculados e comparados com timingSafeEqual, sem sair na
//   primeira correspondencia: o tempo nao revela qual passo casou.
// - `lastStep` (ultimo passo aceito para esta conta) impede o reuso: so conta passo MAIOR. Esta
//   funcao so decide; quem grava o novo `lastStep` precisa fazer a atualizacao condicional no
//   banco, que e o arbitro entre requisicoes paralelas.
export function verifyTotp(secret, code, { now, lastStep = null }) {
  if (typeof code !== "string" || !CODE_PATTERN.test(code)) return { valid: false, step: null };

  const current = stepOf(now);
  const given = Buffer.from(code, "ascii");
  let matched = null;
  for (const step of [current - 1, current, current + 1]) {
    const equal = timingSafeEqual(Buffer.from(totpCode(secret, step), "ascii"), given);
    const fresh = lastStep === null || step > lastStep;
    if (equal && fresh && (matched === null || step > matched)) matched = step;
  }
  return matched === null ? { valid: false, step: null } : { valid: true, step: matched };
}

// Endereco que os apps autenticadores entendem (QR ou link). Rotulo e emissor escapados.
export function buildOtpauthUri({ secretBase32, account, issuer }) {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const query =
    `secret=${secretBase32}&issuer=${encodeURIComponent(issuer)}` +
    `&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_STEP_SECONDS}`;
  return `otpauth://totp/${label}?${query}`;
}
