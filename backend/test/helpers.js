import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/database/prisma.js";

export const ORIGIN = "http://localhost:5173";

// Limites por IP altissimos, para nao interferirem nos testes que nao tratam deles.
const HIGH = { limit: 100000 };
export function makeApp(options = {}) {
  return createApp({
    limits: {
      api: HIGH,
      login: HIGH,
      register: HIGH,
      booking: HIGH,
      bookingUser: HIGH,
      passwordResetRequest: HIGH,
      passwordResetConfirm: HIGH,
      adminApi: HIGH,
      adminLogin: HIGH,
      adminSetup: HIGH,
      adminWrite: HIGH,
      offsiteCreate: HIGH,
      ...options.limits,
    },
    // Sem remetente (null) por padrao: nenhum teste toca em SMTP real.
    mailer: options.mailer ?? null,
    ...(options.logger ? { logger: options.logger } : {}),
    ...(options.now ? { now: options.now } : {}),
  });
}

// Apaga tudo, na ordem das chaves estrangeiras (agenda e sessoes antes de users; tudo que aponta
// para staff_users antes dele). As fichas de anamnese (Restrict) saem antes da consulta e do modelo;
// os lancamentos (Restrict) saem antes do gasto fixo; as regioes e as liberacoes sao Cascade, mas
// ficam explicitas para a ordem nao depender disso. Os movimentos do estoque (Restrict para a
// consulta e o procedimento) saem antes de consultas e procedimentos; os usos (Cascade) antes do
// produto e do procedimento.
export async function resetDb() {
  await prisma.auditLog.deleteMany();
  await prisma.anamnesisRecord.deleteMany();
  await prisma.anamnesisTemplate.deleteMany();
  await prisma.appointmentRating.deleteMany();
  await prisma.financeEntry.deleteMany();
  await prisma.fixedExpense.deleteMany();
  await prisma.stockEvent.deleteMany();
  await prisma.serviceStockUsage.deleteMany();
  await prisma.stockItem.deleteMany();
  await prisma.appointmentFaceRegion.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.scheduleBlock.deleteMany();
  await prisma.workingHours.deleteMany();
  await prisma.professionalService.deleteMany();
  await prisma.serviceFaceRegion.deleteMany();
  await prisma.service.deleteMany();
  await prisma.professional.deleteMany();
  await prisma.session.deleteMany();
  await prisma.passwordResetCode.deleteMany();
  await prisma.loginAttempt.deleteMany();
  await prisma.user.deleteMany();
  await prisma.staffSession.deleteMany();
  await prisma.staffSetupToken.deleteMany();
  await prisma.staffRecoveryCode.deleteMany();
  await prisma.staffPhoto.deleteMany();
  await prisma.staffPermissionGrant.deleteMany();
  await prisma.staffUser.deleteMany();
}

export const validUser = {
  name: "Maria Souza",
  email: "maria@example.com",
  phone: "(83) 98808-1231",
  password: "uma-senha-longa-123",
};

export function post(app, path, body, headers = {}) {
  return request(app)
    .post(path)
    .set("Origin", ORIGIN)
    .set(headers)
    .send(body);
}

export function get(app, path, headers = {}) {
  return request(app).get(path).set(headers);
}

export function registerUser(app, overrides = {}) {
  return post(app, "/api/auth/register", { ...validUser, ...overrides });
}

export function loginUser(app, overrides = {}, headers = {}) {
  return post(
    app,
    "/api/auth/login",
    { email: validUser.email, password: validUser.password, ...overrides },
    headers,
  );
}

// Remetente de e-mail falso: guarda cada mensagem em `sent` e nao envia nada.
export function fakeMailer() {
  const mailer = {
    sent: [],
    send: async (message) => {
      mailer.sent.push(message);
    },
  };
  return mailer;
}

// Codigo de 6 digitos que o e-mail de recuperacao de senha leva.
export function codeFromMail(message) {
  return message.text.match(/^\d{6}$/m)[0];
}

// Espera terminar o que o app deixou para depois da resposta (ex.: gravar o codigo e enviar o
// e-mail de recuperacao de senha).
export function settle(app) {
  return app.locals.background.idle();
}

// Extrai "nome=valor" do Set-Cookie para reenviar no header Cookie.
export function cookieFrom(res) {
  const raw = res.headers["set-cookie"]?.[0];
  return raw ? raw.split(";")[0] : null;
}

export function tokenFrom(res) {
  return cookieFrom(res)?.split("=")[1] ?? null;
}
