import { z } from "zod";
import { resolveAnamnesisKeys } from "./anamnesisKeys.js";

const DEFAULT_APP_ORIGIN = "http://localhost:5173";
const DEFAULT_ADMIN_ORIGIN = "http://localhost:5174";
const MIN_PRODUCTION_BCRYPT_COST = 12;
const DEFAULT_SMTP_PORT = 587;
const IMPLICIT_TLS_SMTP_PORT = 465;
// Tudo ou nada: se qualquer variavel de e-mail estiver definida, estas precisam estar.
const REQUIRED_WITH_SMTP = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"];
const SMTP_VARIABLES = [...REQUIRED_WITH_SMTP, "SMTP_PORT", "SMTP_SECURE"];

// Chave de 32 bytes (AES-256) em base64url canonico, sem preenchimento: 43 caracteres.
const isAdminKeyFormat = (value) => {
  const bytes = Buffer.from(value, "base64url");
  return bytes.length === 32 && bytes.toString("base64url") === value;
};

// "SMTP_HOST=" (vazia) conta como nao definida.
const optional = (schema) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

// O remetente vai para um cabecalho de e-mail: sem quebra de linha nem NUL (injecao de cabecalho).
const isMailbox = (value) =>
  value.includes("@") && !["\r", "\n", "\u0000"].some((char) => value.includes(char));

const envSchema = z
  .object({
    // Explicito, sem padrao: esquecer a variavel nao pode ligar o modo errado em silencio.
    NODE_ENV: z.enum(["development", "test", "production"]),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    // Origem do frontend. Usada na checagem de Origin (CSRF); nao ha CORS.
    APP_ORIGIN: z
      .url()
      .transform((value) => new URL(value).origin)
      .optional(),
    // Origem do painel da equipe (app separado do site). Usada na checagem de Origin do painel, no
    // link de primeiro acesso e para decidir o Secure do cookie. Sempre diferente de APP_ORIGIN.
    ADMIN_ORIGIN: z
      .url()
      .transform((value) => new URL(value).origin)
      .optional(),
    // Chave que cifra os segredos TOTP da equipe (AES-256-GCM): base64url de exatamente 32 bytes,
    // diferente da AUTH_HMAC_KEY.
    ADMIN_TOTP_KEY: z.string().refine(isAdminKeyFormat, {
      message: "deve ser base64url de exatamente 32 bytes (43 caracteres)",
    }),
    // Chaveiro da anamnese (dado de saude, cifrado em repouso com AES-256-GCM): a chave atual (base64url
    // de 32 bytes), o identificador dela (k1, k2...) e, so durante uma troca, as anteriores para ler
    // fichas antigas ("k1:<chave>,k2:<chave>"). As regras estao em anamnesisKeys.js; os valores nunca
    // aparecem em mensagem de erro nem em log.
    ANAMNESIS_KEY: z.string().min(1),
    ANAMNESIS_KEY_ID: z.string().min(1),
    ANAMNESIS_PREVIOUS_KEYS: optional(z.string().max(2000)),
    // Segredo do HMAC dos identificadores de login: base64url de 32 bytes ou mais.
    AUTH_HMAC_KEY: z
      .string()
      .refine((value) => Buffer.from(value, "base64url").length >= 32, {
        message: "deve ser base64url com 32 bytes ou mais",
      }),
    BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
    // Numero exato de proxies reversos na frente da API (nunca "true"); 0 = sem proxy.
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).optional(),
    // E-mail (recuperacao de senha) por SMTP. Sem nenhuma destas, o recurso fica desligado
    // (a API responde 503), inclusive em producao. Os valores nunca sao registrados.
    SMTP_HOST: optional(z.string().trim().min(1).max(255)),
    SMTP_PORT: optional(z.coerce.number().int().min(1).max(65535)),
    // Padrao: TLS implicito so na porta 465; nas demais, STARTTLS.
    SMTP_SECURE: optional(z.enum(["true", "false"]).transform((value) => value === "true")),
    SMTP_USER: optional(z.string().min(1).max(255)),
    SMTP_PASS: optional(z.string().min(1).max(1024)),
    MAIL_FROM: optional(
      z
        .string()
        .trim()
        .min(1)
        .max(320)
        .refine(isMailbox, { message: "deve ser um e-mail ou 'Nome <e-mail>', em uma linha" }),
    ),
  })
  .superRefine((value, ctx) => {
    const require = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });

    if (SMTP_VARIABLES.some((name) => value[name] !== undefined)) {
      for (const name of REQUIRED_WITH_SMTP) {
        if (value[name] === undefined) {
          require(name, "obrigatoria quando qualquer variavel de e-mail (SMTP_*, MAIL_FROM) esta definida");
        }
      }
    }

    const appOrigin = value.APP_ORIGIN ?? DEFAULT_APP_ORIGIN;
    const adminOrigin = value.ADMIN_ORIGIN ?? DEFAULT_ADMIN_ORIGIN;
    if (adminOrigin === appOrigin) {
      require("ADMIN_ORIGIN", "deve ser diferente de APP_ORIGIN (o painel nao divide a origem do site)");
    }
    if (
      isAdminKeyFormat(value.ADMIN_TOTP_KEY) &&
      Buffer.from(value.ADMIN_TOTP_KEY, "base64url").equals(Buffer.from(value.AUTH_HMAC_KEY, "base64url"))
    ) {
      require("ADMIN_TOTP_KEY", "deve ser diferente de AUTH_HMAC_KEY");
    }

    // Chaveiro da anamnese: formato, kid, repeticao e diferenca das outras chaves em todos os
    // ambientes; chave publica e de baixa entropia so em producao. Cita so o nome da variavel.
    const anamnesis = resolveAnamnesisKeys(value, {
      production: value.NODE_ENV === "production",
      others: [
        { name: "ADMIN_TOTP_KEY", value: value.ADMIN_TOTP_KEY },
        { name: "AUTH_HMAC_KEY", value: value.AUTH_HMAC_KEY },
      ],
    });
    for (const { variable, message } of anamnesis.problems) require(variable, message);

    if (value.NODE_ENV !== "production") return;

    if (value.BCRYPT_COST < MIN_PRODUCTION_BCRYPT_COST) {
      require("BCRYPT_COST", `em producao deve ser ${MIN_PRODUCTION_BCRYPT_COST} ou mais`);
    }
    if (value.APP_ORIGIN === undefined) {
      require("APP_ORIGIN", "obrigatoria em producao");
    } else if (!value.APP_ORIGIN.startsWith("https://")) {
      require("APP_ORIGIN", "em producao deve usar https://");
    }
    if (value.ADMIN_ORIGIN === undefined) {
      require("ADMIN_ORIGIN", "obrigatoria em producao");
    } else if (!value.ADMIN_ORIGIN.startsWith("https://")) {
      require("ADMIN_ORIGIN", "em producao deve usar https://");
    }
    if (value.TRUST_PROXY_HOPS === undefined) {
      require("TRUST_PROXY_HOPS", "obrigatoria em producao (0 = sem proxy)");
    }
  })
  .transform((value) => {
    const smtpPort = value.SMTP_PORT ?? DEFAULT_SMTP_PORT;
    return {
      ...value,
      APP_ORIGIN: value.APP_ORIGIN ?? DEFAULT_APP_ORIGIN,
      ADMIN_ORIGIN: value.ADMIN_ORIGIN ?? DEFAULT_ADMIN_ORIGIN,
      SMTP_PORT: smtpPort,
      SMTP_SECURE: value.SMTP_SECURE ?? smtpPort === IMPLICIT_TLS_SMTP_PORT,
    };
  });

// Falha cedo e informa so o nome da variavel e a regra violada, nunca o valor.
export function parseEnv(source) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Variaveis de ambiente invalidas (${problems}). Veja backend/.env.example.`);
  }
  return Object.freeze(result.data);
}

export const env = parseEnv(process.env);
