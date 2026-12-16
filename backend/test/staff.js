import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { env } from "../src/config/env.js";
import { prisma } from "../src/database/prisma.js";
import { hashStaffRecoveryCode } from "../src/utils/crypto.js";
import { encryptSecret } from "../src/utils/secretBox.js";
import { generateTotpSecret, stepOf, totpCode } from "../src/utils/totp.js";
import { DEFAULT_RECEPTION_GRANTS } from "../src/modules/staff/staff.permissions.js";
import { formatRecoveryCode, generateRecoveryCodes } from "../src/modules/staff/staff.recoveryCodes.js";
import { cookieFrom } from "./helpers.js";

export const ADMIN_ORIGIN = "http://localhost:5174";
export const STAFF_PASSWORD = "senha-da-equipe-123";
export const GENERIC_401 = "E-mail, senha ou código incorretos.";

// Relogio controlavel (o createApp aceita `now`): permite avancar para o proximo passo TOTP e
// testar as expiracoes. Comeca no inicio de um passo de 30 s.
export function makeClock(start = new Date("2031-03-03T12:00:00Z")) {
  let time = start.getTime();
  const clock = () => new Date(time);
  clock.advance = (ms) => {
    time += ms;
  };
  clock.set = (date) => {
    time = date.getTime();
  };
  return clock;
}

const key = () => Buffer.from(env.ADMIN_TOTP_KEY, "base64url");

// Cria uma conta da equipe ja com o primeiro acesso concluido (ou, com `setup: false`, sem senha
// nem segundo fator). Devolve tambem o segredo, os codigos de recuperacao e funcoes para gerar o
// codigo do app no instante pedido. A recepcao nasce com as seis liberacoes padrao (como o convite);
// `grants` troca a lista (use `[]` para a recepcao sem nenhuma liberacao).
export async function seedStaff({
  role = "RECEPTION",
  name = "Carla Recepcao",
  email = `${randomUUID()}@example.com`,
  password = STAFF_PASSWORD,
  setup = true,
  disabled = false,
  recoveryCodes = 10,
  lastStep = null,
  grants = role === "RECEPTION" ? DEFAULT_RECEPTION_GRANTS : [],
} = {}) {
  const id = randomUUID();
  const secret = generateTotpSecret();
  const row = await prisma.staffUser.create({
    data: {
      id,
      name,
      email,
      role,
      ...(role === "OWNER" ? { isOwner: true } : {}),
      ...(setup
        ? {
            passwordHash: await bcrypt.hash(password, 4),
            totpSecretEnc: encryptSecret(secret, key(), id),
            totpEnabledAt: new Date("2031-01-01T00:00:00Z"),
            totpLastStep: lastStep,
          }
        : {}),
      ...(disabled ? { disabledAt: new Date("2031-01-02T00:00:00Z") } : {}),
    },
  });

  if (grants.length > 0) {
    await prisma.staffPermissionGrant.createMany({
      data: grants.map((permission) => ({ staffUserId: id, permission })),
    });
  }

  const codes = setup ? generateRecoveryCodes(recoveryCodes) : [];
  if (codes.length > 0) {
    await prisma.staffRecoveryCode.createMany({
      data: codes.map((code) => ({ staffUserId: id, codeHash: hashStaffRecoveryCode(id, code) })),
    });
  }

  return {
    id,
    row,
    email,
    password,
    secret,
    codeAt: (date) => totpCode(secret, stepOf(date)),
    recoveryCodes: codes.map(formatRecoveryCode),
  };
}

export function adminPost(app, path, body, headers = {}) {
  const req = request(app).post(path).set("Origin", ADMIN_ORIGIN).set(headers);
  return body === undefined ? req : req.send(body);
}

export function adminGet(app, path, headers = {}) {
  return request(app).get(path).set(headers);
}

export function adminDelete(app, path, headers = {}) {
  return request(app).delete(path).set("Origin", ADMIN_ORIGIN).set(headers);
}

// Entra com os tres fatores. `now` e o relogio do app (o codigo sai do mesmo instante).
export function loginStaff(app, seeded, { now, code, password, email, headers } = {}) {
  return adminPost(
    app,
    "/api/admin/auth/login",
    {
      email: email ?? seeded.email,
      password: password ?? seeded.password,
      code: code ?? seeded.codeAt(now ? now() : new Date()),
    },
    headers,
  );
}

// Entra e devolve o cookie. Avanca o relogio um passo (30 s) para o proximo codigo estar livre.
export async function signInStaff(app, seeded, clock) {
  const res = await loginStaff(app, seeded, { now: clock });
  if (res.status !== 200) throw new Error(`login do teste falhou: ${res.status}`);
  clock.advance(30_000);
  return cookieFrom(res);
}

// Pedido do painel ja autenticado.
export function staffApi(app, cookie) {
  const withCookie = (req) => (cookie ? req.set("Cookie", cookie) : req);
  return {
    get: (path) => withCookie(request(app).get(path)),
    put: (path, body) => withCookie(request(app).put(path).set("Origin", ADMIN_ORIGIN)).send(body),
    patch: (path, body) => withCookie(request(app).patch(path).set("Origin", ADMIN_ORIGIN)).send(body),
    delete: (path) => withCookie(request(app).delete(path).set("Origin", ADMIN_ORIGIN)),
    post: (path, body) => {
      const req = withCookie(request(app).post(path).set("Origin", ADMIN_ORIGIN));
      return body === undefined ? req : req.send(body);
    },
  };
}
