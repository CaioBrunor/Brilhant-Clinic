import { z } from "zod";
import { parseWith } from "../../utils/validate.js";

const email = z.string().trim().toLowerCase().max(254);
const name = z.string().trim().min(1).max(100);

// Codigo do app autenticador da proprietaria. Formato errado NAO da 422 (distinguiria o caso): o
// service responde o mesmo 401 REAUTH_FAILED de qualquer codigo errado, inclusive o de recuperacao.
const reauthCode = z.string().trim().min(1).max(32);

// Estritos: perfil, estado e id nunca vem do corpo (a conta convidada e sempre RECEPTION).
const inviteSchema = z.strictObject({ name, email: email.pipe(z.email()), reauthCode });
const reauthSchema = z.strictObject({ reauthCode });
const idParamSchema = z.strictObject({ id: z.uuid() });

export const parseInviteInput = (body) => parseWith(inviteSchema, body ?? {});
export const parseReauthInput = (body) => parseWith(reauthSchema, body ?? {});
export const parseStaffIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
