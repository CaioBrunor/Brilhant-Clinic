import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Cifra de segredos em repouso (AES-256-GCM). Formato: v1.<iv>.<cifra>.<tag>, cada parte em
// base64url. O AAD (id da conta) amarra o segredo a quem o possui: copiado para outra conta, nao
// decifra. Funcoes puras: a chave entra como argumento.
const VERSION = "v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const BAD_FORMAT = "Formato de segredo cifrado invalido.";

function assertKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== KEY_BYTES) {
    throw new Error("A chave de cifra precisa ter 32 bytes.");
  }
}

export function encryptSecret(plaintext, key, aad) {
  assertKey(key);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return [VERSION, iv, encrypted, cipher.getAuthTag()]
    .map((part) => (typeof part === "string" ? part : part.toString("base64url")))
    .join(".");
}

export function decryptSecret(box, key, aad) {
  assertKey(key);
  const parts = typeof box === "string" ? box.split(".") : [];
  if (parts.length !== 4 || parts[0] !== VERSION) throw new Error(BAD_FORMAT);

  const iv = Buffer.from(parts[1], "base64url");
  const encrypted = Buffer.from(parts[2], "base64url");
  const tag = Buffer.from(parts[3], "base64url");
  // O formato e fixo: IV e tag de tamanho diferente nunca foram gerados por esta funcao.
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) throw new Error(BAD_FORMAT);

  const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: TAG_BYTES });
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}
