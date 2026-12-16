// Chaveiro da anamnese (docs/painel-administrativo.md, 17.5): ANAMNESIS_KEY + ANAMNESIS_KEY_ID e,
// so para ler fichas antigas durante uma troca, ANAMNESIS_PREVIOUS_KEYS ("k1:<chave>,k2:<chave>").
// Este arquivo so confere e monta o mapa kid -> chave; nunca devolve nem imprime o valor de uma
// chave em mensagem de erro: so o NOME da variavel e a regra violada.

export const KEY_BYTES = 32;
export const KID_PATTERN = /^k\d{1,3}$/;

// Valores publicos: o do .env.example e o dos testes (backend/test/setup.js). Em producao a API
// nao inicia com nenhum deles (quem copia o .env.example ou a chave dos testes teria cifra de
// fachada, conhecida por quem le o repositorio).
export const ENV_EXAMPLE_ANAMNESIS_KEY = "gere-uma-chave-propria-para-a-anamnese";
export const TEST_ANAMNESIS_KEY = "4EGwdA3vQ8_eUqvGIB4ED2-dBfq0su5lIMdf0xL5vGw";
const PUBLIC_VALUES = new Set([ENV_EXAMPLE_ANAMNESIS_KEY, TEST_ANAMNESIS_KEY]);

// base64url canonico de exatamente 32 bytes (43 caracteres, sem preenchimento).
export const isKeyFormat = (value) => {
  if (typeof value !== "string") return false;
  const bytes = Buffer.from(value, "base64url");
  return bytes.length === KEY_BYTES && bytes.toString("base64url") === value;
};

// Baixa entropia: menos de 16 valores de byte distintos entre os 32 (zeros, byte repetido, padroes
// curtos). Uma chave sorteada tem cerca de 28 valores distintos.
export const MIN_DISTINCT_BYTES = 16;
export const isLowEntropy = (value) => new Set(Buffer.from(value, "base64url")).size < MIN_DISTINCT_BYTES;

export const isKnownPublicKey = (value) => PUBLIC_VALUES.has(value);

// Le "k1:<chave>,k2:<chave>". Devolve { entries: [{ kid, key }], malformed: boolean }.
function parsePrevious(text) {
  if (text === undefined) return { entries: [], malformed: false };
  const entries = [];
  for (const part of text.split(",")) {
    const separator = part.indexOf(":");
    const kid = separator === -1 ? "" : part.slice(0, separator).trim();
    const key = separator === -1 ? "" : part.slice(separator + 1).trim();
    if (!KID_PATTERN.test(kid)) return { entries: [], malformed: true };
    entries.push({ kid, key });
  }
  return { entries, malformed: false };
}

// Confere as variaveis e devolve { problems: [{ variable, message }], keys: Map<kid, Buffer> }.
// `others` sao as chaves que NAO podem se repetir aqui (ADMIN_TOTP_KEY e AUTH_HMAC_KEY).
// `production` liga a recusa das chaves publicas e de baixa entropia.
export function resolveAnamnesisKeys(source, { others = [], production = false } = {}) {
  const problems = [];
  const problem = (variable, message) => problems.push({ variable, message });
  const keys = new Map();

  const current = source.ANAMNESIS_KEY;
  const currentKid = source.ANAMNESIS_KEY_ID;
  if (!isKeyFormat(current)) problem("ANAMNESIS_KEY", "deve ser base64url de exatamente 32 bytes (43 caracteres)");
  if (typeof currentKid !== "string" || !KID_PATTERN.test(currentKid)) {
    problem("ANAMNESIS_KEY_ID", "deve ter o formato k1, k2... (a letra k e de 1 a 3 digitos)");
  }

  const previous = parsePrevious(source.ANAMNESIS_PREVIOUS_KEYS);
  if (previous.malformed) {
    problem("ANAMNESIS_PREVIOUS_KEYS", "formato invalido (use k1:<chave>,k2:<chave>, com kid k + 1 a 3 digitos)");
  }
  for (const entry of previous.entries) {
    if (!isKeyFormat(entry.key)) {
      problem("ANAMNESIS_PREVIOUS_KEYS", "cada chave deve ser base64url de exatamente 32 bytes");
      break;
    }
  }
  if (problems.length > 0) return { problems, keys };

  const all = [{ variable: "ANAMNESIS_KEY", kid: currentKid, key: current }].concat(
    previous.entries.map((entry) => ({ variable: "ANAMNESIS_PREVIOUS_KEYS", ...entry })),
  );

  const seenKids = new Set();
  const seenKeys = new Set();
  for (const entry of all) {
    if (seenKids.has(entry.kid)) problem(entry.variable, "o identificador da chave (kid) nao pode se repetir");
    seenKids.add(entry.kid);
    if (seenKeys.has(entry.key)) problem(entry.variable, "nao pode repetir uma chave do chaveiro");
    seenKeys.add(entry.key);
    if (others.some((other) => other.value === entry.key)) {
      problem(entry.variable, `nao pode ser igual a ${others.find((other) => other.value === entry.key).name}`);
    }
    if (production && isKnownPublicKey(entry.key)) {
      problem(entry.variable, "em producao nao pode ser a chave do .env.example nem a dos testes");
    }
    if (production && isLowEntropy(entry.key)) {
      problem(entry.variable, `em producao deve ter pelo menos ${MIN_DISTINCT_BYTES} valores de byte distintos (chave aleatoria)`);
    }
    keys.set(entry.kid, Buffer.from(entry.key, "base64url"));
  }
  return { problems, keys };
}
