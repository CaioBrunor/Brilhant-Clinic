import { z } from "zod";
import { normalizePhoneBR } from "../../utils/phone.js";
import { parseWith } from "../../utils/validate.js";
import { MESSAGES, PASSWORD_MAX_BYTES, PASSWORD_MIN_CHARS } from "./auth.policy.js";

const email = z.string().trim().toLowerCase().max(254);
// Formato de e-mail aceito no cadastro (ASCII). O login usa o MESMO criterio para decidir se
// vale consultar o banco: a colacao _ci do MySQL ignora acentos e alguns caracteres, e uma
// variacao ("josé@") casaria com a conta "jose@" sem compartilhar o contador de tentativas.
const emailFormat = z.email();
export const isWellFormedEmail = (value) => emailFormat.safeParse(value).success;

// Campos compartilhados entre o cadastro e a edicao do perfil (PATCH /me).
const nameField = z.string().trim().min(1).max(100);
const phoneField = z
  .string()
  .max(40)
  .refine((value) => normalizePhoneBR(value) !== null, {
    message: "Informe um telefone brasileiro válido, com DDD.",
  })
  .transform((value) => normalizePhoneBR(value));

// Regras da senha nova: cadastro e recuperacao de senha usam exatamente as mesmas.
export const newPasswordField = z
  .string()
  .refine((value) => Array.from(value).length >= PASSWORD_MIN_CHARS, {
    message: `A senha deve ter pelo menos ${PASSWORD_MIN_CHARS} caracteres.`,
  })
  .refine((value) => Buffer.byteLength(value, "utf8") <= PASSWORD_MAX_BYTES, {
    message: `A senha deve ter no máximo ${PASSWORD_MAX_BYTES} bytes (acentos e emojis ocupam mais de 1 byte).`,
  })
  .refine((value) => !value.includes("\u0000"), {
    message: "A senha contém um caractere não permitido.",
  });

// Senha igual ao nome, ao e-mail ou ao telefone (`phone` em E.164, "+55..."). No cadastro a
// regra roda no schema; na recuperacao de senha so o service pode rodar, porque os dados
// vem do banco, e so depois de o codigo ser aceito (antes, a diferenca de resposta
// revelaria que a conta existe).
export function isPasswordTooSimilar(rawPassword, { name, email: accountEmail, phone }) {
  const password = rawPassword.trim().toLowerCase();
  const nationalNumber = phone.slice(3); // sem o "+55"
  // Senha que e o telefone em qualquer formatacao (so digitos e pontuacao de telefone).
  const digits = password.replace(/\D/g, "");
  const isPhone =
    /^\+?[\d\s().-]+$/.test(password) &&
    (digits === nationalNumber || digits === `55${nationalNumber}`);

  return isPhone || password === accountEmail || password === name.toLowerCase();
}

const registerSchema = z
  .strictObject({
    name: nameField,
    email: email.pipe(z.email()),
    phone: phoneField,
    password: newPasswordField,
  })
  .superRefine((data, ctx) => {
    if (isPasswordTooSimilar(data.password, data)) {
      ctx.addIssue({ code: "custom", path: ["password"], message: MESSAGES.passwordSimilar });
    }
  });

// No login o formato do e-mail NAO gera erro 422 (isso distinguiria o caso): o service trata
// e-mail invalido como falha comum. A senha nao e validada por regra de composicao: so um teto de tamanho para nao
// processar corpos absurdos. Acima de 72 bytes ela e tratada como incorreta pelo service.
// `remember` ("lembre de mim"): booleano opcional; so aceita true ou false de verdade.
const loginSchema = z.strictObject({
  email: email.min(1),
  password: z.string().min(1).max(1024),
  remember: z.boolean().default(false),
});

// Recuperacao de senha. O e-mail segue as mesmas regras do cadastro (ASCII): isso tambem
// impede variacoes que a colacao do banco trataria como a mesma conta.
const passwordResetRequestSchema = z.strictObject({ email: email.pipe(z.email()) });

const passwordResetConfirmSchema = z.strictObject({
  email: email.pipe(z.email()),
  code: z
    .string()
    .trim()
    .refine((value) => /^\d{6}$/.test(value), { message: "O código deve ter 6 dígitos." }),
  password: newPasswordField,
});

// E-mail nao e editavel. Ao menos um campo precisa vir.
const profileSchema = z
  .strictObject({ name: nameField.optional(), phone: phoneField.optional() })
  .refine((data) => data.name !== undefined || data.phone !== undefined, {
    message: "Informe o nome ou o telefone.",
  });

export const parseProfileInput = (body) => parseWith(profileSchema, body ?? {});
export const parseRegisterInput = (body) => parseWith(registerSchema, body ?? {});
export const parseLoginInput = (body) => parseWith(loginSchema, body ?? {});
export const parsePasswordResetRequestInput = (body) =>
  parseWith(passwordResetRequestSchema, body ?? {});
export const parsePasswordResetConfirmInput = (body) =>
  parseWith(passwordResetConfirmSchema, body ?? {});
