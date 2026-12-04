import { randomInt } from "node:crypto";
import { RECOVERY_CODE_COUNT } from "./staff.policy.js";

// Codigo de recuperacao: 10 caracteres de um alfabeto de 32 simbolos sem ambiguidade (sem I, O, 0
// e 1): 50 bits. Mostrado como XXXXX-XXXXX. Nunca confunde com o codigo do app (6 digitos).
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const LENGTH = 10;
const NORMALIZED_PATTERN = /^[A-HJ-NP-Z2-9]{10}$/;

export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT) {
  return Array.from({ length: count }, () =>
    Array.from({ length: LENGTH }, () => ALPHABET[randomInt(0, ALPHABET.length)]).join(""),
  );
}

export const formatRecoveryCode = (normalized) => `${normalized.slice(0, 5)}-${normalized.slice(5)}`;

// Maiusculas, sem hifen nem espacos. Devolve null se nao tem o formato de um codigo.
export function normalizeRecoveryCode(text) {
  if (typeof text !== "string") return null;
  const normalized = text.replace(/[\s-]/g, "").toUpperCase();
  return NORMALIZED_PATTERN.test(normalized) ? normalized : null;
}
