import { env } from "../../config/env.js";

const isProduction = env.NODE_ENV === "production";
// O Secure vem do esquema de ADMIN_ORIGIN (producao e teste por tunel sao https://).
const isSecureOrigin = env.ADMIN_ORIGIN.startsWith("https://");

// Nome diferente do `sid` do paciente: em localhost os cookies nao separam portas. Em producao,
// "__Host-" (exige Secure, Path=/ e nenhum Domain): nenhum outro subdominio consegue gravar ou
// sobrescrever o cookie. A API le SO esse nome em producao: um `admin_sid` enviado e ignorado.
export function staffCookieName(production = isProduction) {
  return production ? "__Host-admin_sid" : "admin_sid";
}

// SameSite=Strict, sem Domain e sem Max-Age (o cookie acaba ao fechar o navegador; o servidor
// ainda impoe 4 h e 30 min sem uso). O Strict nao separa site e painel (sao o "mesmo site"): quem
// separa e o Origin estrito (middlewares/verifyOrigin.js) e o prefixo __Host-.
export function staffCookieOptions(secure = isSecureOrigin) {
  return { httpOnly: true, secure, sameSite: "strict", path: "/" };
}

export const STAFF_COOKIE_NAME = staffCookieName();

export function setStaffSessionCookie(res, token) {
  res.cookie(STAFF_COOKIE_NAME, token, staffCookieOptions());
}

// Limpa com os mesmos atributos usados ao definir, senao o navegador pode ignorar.
export function clearStaffSessionCookie(res) {
  res.clearCookie(STAFF_COOKIE_NAME, staffCookieOptions());
}

export function readStaffToken(req) {
  return req.cookies?.[STAFF_COOKIE_NAME];
}
