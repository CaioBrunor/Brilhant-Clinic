import { z } from "zod";
import { parseWith } from "../../utils/validate.js";
import { GRANTABLE_PERMISSIONS } from "./staff.permissions.js";

const email = z.string().trim().toLowerCase().max(254);
const name = z.string().trim().min(1).max(100);

// Codigo do app autenticador da proprietaria. Formato errado NAO da 422 (distinguiria o caso): o
// service responde o mesmo 401 REAUTH_FAILED de qualquer codigo errado, inclusive o de recuperacao.
const reauthCode = z.string().trim().min(1).max(32);

// Estritos: perfil, estado e id nunca vem do corpo (a conta convidada e sempre RECEPTION).
const inviteSchema = z.strictObject({ name, email: email.pipe(z.email()), reauthCode });
const reauthSchema = z.strictObject({ reauthCode });
const idParamSchema = z.strictObject({ id: z.uuid() });

// Permissoes: o conjunto INTEIRO, so das 8 liberaveis (qualquer outra, inclusive `offsite.withdraw` e
// as nunca liberaveis, e 422), sem repeticao, e `anamnesis.fill` so com `anamnesis.view`. Validado
// ANTES de gastar o codigo do autenticador.
const permissionsSchema = z
  .strictObject({
    permissions: z.array(z.enum(GRANTABLE_PERMISSIONS)).max(GRANTABLE_PERMISSIONS.length),
    reauthCode,
  })
  .superRefine((value, ctx) => {
    if (new Set(value.permissions).size !== value.permissions.length) {
      ctx.addIssue({ code: "custom", path: ["permissions"], message: "Permissão repetida." });
    }
    if (value.permissions.includes("anamnesis.fill") && !value.permissions.includes("anamnesis.view")) {
      ctx.addIssue({
        code: "custom",
        path: ["permissions"],
        message: "Preencher anamnese exige poder ver anamnese.",
      });
    }
  });

export const parseSetPermissionsInput = (body) => parseWith(permissionsSchema, body ?? {});
export const parseInviteInput = (body) => parseWith(inviteSchema, body ?? {});
export const parseReauthInput = (body) => parseWith(reauthSchema, body ?? {});
export const parseStaffIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
