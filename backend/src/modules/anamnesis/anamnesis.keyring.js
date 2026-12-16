import { KID_PATTERN, resolveAnamnesisKeys } from "../../config/anamnesisKeys.js";
import { decryptSecret, encryptSecret } from "../../utils/secretBox.js";

// Erro de chave (kid desconhecido ou formato sem identificador). O log registra so o nome.
export class AnamnesisKeyError extends Error {
  constructor(message) {
    super(message);
    this.name = "AnamnesisKeyError";
  }
}

// AAD: amarra o conteudo cifrado a esta ficha, esta consulta, este modelo e esta versao da ficha.
// Copiado para outra ficha, consulta ou modelo, ou devolvido a uma versao anterior, nao decifra.
export const recordAad = ({ id, appointmentId, templateId, version }) =>
  `anamnesis-record:${id}:${appointmentId}:${templateId}:${version}`;

// Chaveiro: Map kid -> chave. Tudo que se grava usa a chave ATUAL; o kid gravado no prefixo
// (`<kid>.v1.<iv>.<cifra>.<tag>`) escolhe a chave na leitura. kid fora do mapa e erro.
export function createKeyring({ currentKid, keys }) {
  if (!keys.has(currentKid)) throw new AnamnesisKeyError("A chave atual nao esta no chaveiro.");

  const kidOf = (box) => {
    const separator = typeof box === "string" ? box.indexOf(".") : -1;
    const kid = separator === -1 ? "" : box.slice(0, separator);
    return KID_PATTERN.test(kid) ? kid : null;
  };

  return Object.freeze({
    currentKid,
    kidOf,
    has: (kid) => keys.has(kid),
    encrypt(plaintext, aad) {
      return `${currentKid}.${encryptSecret(plaintext, keys.get(currentKid), aad)}`;
    },
    decrypt(box, aad) {
      const kid = kidOf(box);
      if (kid === null || !keys.has(kid)) throw new AnamnesisKeyError("Chave desconhecida.");
      return decryptSecret(box.slice(kid.length + 1), keys.get(kid), aad).toString("utf8");
    },
  });
}

// Chaveiro do ambiente (ja validado por config/env.js).
export function keyringFromEnv(env) {
  const { keys } = resolveAnamnesisKeys(env);
  return createKeyring({ currentKid: env.ANAMNESIS_KEY_ID, keys });
}
