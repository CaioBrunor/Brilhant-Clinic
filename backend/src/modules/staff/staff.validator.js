import { z } from "zod";
import { parseWith } from "../../utils/validate.js";
import { newPasswordField } from "../auth/auth.validator.js";

const email = z.string().trim().toLowerCase().max(254);
const name = z.string().trim().min(1).max(100);

// Codigo de um segundo fator: 6 digitos do app ou codigo de recuperacao. O formato NAO gera 422
// (isso distinguiria o caso): o service trata formato errado como falha comum, a mesma 401.
const secondFactorCode = z.string().trim().min(1).max(32);

// Todos os esquemas sao estritos: campo a mais (role, status, remember, createdByStaffId...) da 422.

// No login o formato do e-mail NAO gera 422: o service trata como falha comum. O painel nao tem
// "lembre de mim": `remember` e campo nao permitido.
const loginSchema = z.strictObject({
  email: email.min(1),
  password: z.string().min(1).max(1024),
  code: secondFactorCode,
});

// Troca de senha: reautentica com a senha atual e o codigo do app.
const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(1024),
  newPassword: newPasswordField,
  code: secondFactorCode,
});

// Acoes que so pedem o codigo do app (novos codigos de recuperacao, encerrar outras sessoes).
const reauthSchema = z.strictObject({ code: secondFactorCode });

// O convite tem 43 caracteres; o teto so evita processar corpos absurdos. Formato errado nao
// da 422: o service responde o mesmo 400 de convite invalido.
const token = z.string().min(1).max(200);
const setupStartSchema = z.strictObject({ token });
const setupCompleteSchema = z.strictObject({ token, password: newPasswordField, code: secondFactorCode });

// Conta criada pelo script (nunca por rota): nome e e-mail com as regras do cadastro.
const accountInputSchema = z.strictObject({ name, email: email.pipe(z.email()) });

const emailOnlySchema = z.strictObject({ email: email.pipe(z.email()) });

export const parseLoginInput = (body) => parseWith(loginSchema, body ?? {});
export const parseChangePasswordInput = (body) => parseWith(changePasswordSchema, body ?? {});
export const parseReauthInput = (body) => parseWith(reauthSchema, body ?? {});
export const parseSetupStartInput = (body) => parseWith(setupStartSchema, body ?? {});
export const parseSetupCompleteInput = (body) => parseWith(setupCompleteSchema, body ?? {});
export const parseAccountInput = (input) => parseWith(accountInputSchema, input ?? {});
export const parseEmailInput = (value) => parseWith(emailOnlySchema, { email: value }).email;

// Senha igual ao nome ou ao e-mail da conta (a equipe nao tem telefone cadastrado).
export function isStaffPasswordTooSimilar(rawPassword, { name: accountName, email: accountEmail }) {
  const password = rawPassword.trim().toLowerCase();
  return password === accountEmail || password === accountName.toLowerCase();
}
