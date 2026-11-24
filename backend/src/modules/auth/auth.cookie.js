import { env } from "../../config/env.js";
import { REMEMBERED_SESSION_MAX_AGE_MS } from "./auth.policy.js";

const isProduction = env.NODE_ENV === "production";

// "__Host-" exige Secure, Path=/ e nenhum Domain; so e usavel em HTTPS (producao).
export function sessionCookieName(production = isProduction) {
  return production ? "__Host-sid" : "sid";
}

export function sessionCookieOptions(production = isProduction) {
  return {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: "/",
  };
}

export const COOKIE_NAME = sessionCookieName();

// Sem "lembre de mim": cookie de sessao, sem Max-Age nem Expires (acaba ao fechar o
// navegador; o servidor ainda impoe 5 h e 1 h de inatividade). Com "lembre de mim": Max-Age
// de 30 dias, igual a expiracao absoluta da sessao no servidor.
export function setSessionCookie(res, token, { remember = false } = {}) {
  const options = sessionCookieOptions();
  res.cookie(
    COOKIE_NAME,
    token,
    remember ? { ...options, maxAge: REMEMBERED_SESSION_MAX_AGE_MS } : options,
  );
}

// Limpa com os mesmos atributos usados ao definir, senao o navegador pode ignorar.
export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, sessionCookieOptions());
}

export function readSessionToken(req) {
  return req.cookies?.[COOKIE_NAME];
}
