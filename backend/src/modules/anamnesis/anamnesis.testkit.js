// Apoio dos testes da anamnese (nao e teste: o nome nao termina em .test.js). Monta a clinica, as
// pessoas da equipe com cada nivel de acesso e atalhos para as rotas.
import { prisma } from "../../database/prisma.js";
import { createApp } from "../../app.js";
import { keyringFromEnv } from "./anamnesis.keyring.js";
import { syncBuiltinTemplates } from "./anamnesis.seed.js";
import { resetDb } from "../../../test/helpers.js";
import { DAYS, NOW, at, seedClinic, signIn } from "../../../test/scheduling.js";
import { makeClock, seedStaff, signInStaff, staffApi } from "../../../test/staff.js";
import { DEFAULT_RECEPTION_GRANTS } from "../staff/staff.permissions.js";
import { env } from "../../config/env.js";
import { silentLogger } from "../../utils/logger.js";

export { DAYS, NOW, at };
export const CANARY = "CANARIO-SAUDE-7319";
export const BASE = "/api/admin/anamnesis";
const HIGH = { limit: 100000 };

// Respostas minimas validas para as perguntas (nunca escolhe uma que acione condicional).
export function simpleAnswers(questions) {
  return questions.map((question) => {
    if (question.showWhen !== null) return null;
    switch (question.type) {
      case "SIM_NAO":
        return { value: false };
      case "SIM_NAO_DETALHE":
        return { value: false, detail: null };
      case "TEXTO_CURTO":
      case "TEXTO_LONGO":
        return "ok";
      case "ESCOLHA_UNICA":
        return 0;
      default: {
        const exclusive = question.options.findIndex((option) => option.exclusive);
        return [exclusive === -1 ? 0 : exclusive];
      }
    }
  });
}

// Modelo personalizado pequeno, com um exemplo de cada coisa que importa.
export const customQuestions = () => [
  { label: "Tem alguma alergia?", type: "SIM_NAO_DETALHE", detailLabel: "A quê?", required: true, options: [], showWhen: null },
  { label: "Descreva a reação", type: "TEXTO_LONGO", detailLabel: null, required: true, options: [], showWhen: { answer: true } },
  {
    label: "Condições",
    type: "MULTIPLA_ESCOLHA",
    detailLabel: null,
    required: false,
    options: [
      { label: "Diabetes", exclusive: false },
      { label: "Pressão alta", exclusive: false },
      { label: "Nenhuma", exclusive: true },
    ],
    showWhen: null,
  },
  { label: "Observações", type: "TEXTO_CURTO", detailLabel: null, required: false, options: [], showWhen: null },
];

// Cria o app com limites folgados, relogio controlavel e, se quiser, chaveiro e logger proprios.
export function buildApp({ limits, logger = silentLogger, keyring, clock } = {}) {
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
      ...limits,
    },
    mailer: null,
    logger,
    now: clock,
    anamnesisKeyring: keyring ?? keyringFromEnv(env),
  });
}

// Cenario: clinica, modelos prontos, dona, recepcoes (so ver, ver e preencher, sem anamnese), paciente
// com conta e relogio fixo na segunda 2030-03-04 09:00.
export async function setupAnamnesis({ limits, logger, keyring } = {}) {
  await resetDb();
  const clinic = await seedClinic();
  await syncBuiltinTemplates(prisma);
  const clock = makeClock(NOW);
  const app = buildApp({ limits, logger, keyring, clock });

  const owner = await seedStaff({ role: "OWNER", name: "Brunna Teste", email: "dona@example.com" });
  const viewer = await seedStaff({
    name: "Vera Ver",
    email: "ver@example.com",
    grants: [...DEFAULT_RECEPTION_GRANTS, "anamnesis.view"],
  });
  const filler = await seedStaff({
    name: "Fabi Preenche",
    email: "preenche@example.com",
    grants: [...DEFAULT_RECEPTION_GRANTS, "anamnesis.view", "anamnesis.fill"],
  });
  const plain = await seedStaff({ name: "Paula Padrao", email: "padrao@example.com" });
  const cookies = {
    owner: await signInStaff(app, owner, clock),
    viewer: await signInStaff(app, viewer, clock),
    filler: await signInStaff(app, filler, clock),
    plain: await signInStaff(app, plain, clock),
  };
  clock.set(NOW);

  const patient = await signIn(app, "paciente@example.com");
  await prisma.user.update({ where: { id: patient.id }, data: { name: "Maria Paciente", phone: "+5583988081231" } });

  return {
    app,
    clock,
    clinic,
    patient,
    staff: { owner, viewer, filler, plain },
    cookies,
    asOwner: staffApi(app, cookies.owner),
    asViewer: staffApi(app, cookies.viewer),
    asFiller: staffApi(app, cookies.filler),
    asPlain: staffApi(app, cookies.plain),
    anonymous: staffApi(app),
  };
}

export const builtin = (key) => prisma.anamnesisTemplate.findUniqueOrThrow({ where: { builtinKey: key } });

export async function createCustomTemplate(ctx, { title = "Modelo da clínica", questions = customQuestions() } = {}) {
  const res = await ctx.asOwner.post(`${BASE}/templates`, { title, questions });
  if (res.status !== 201) throw new Error(`modelo de teste nao criado: ${res.status}`);
  return res.body.data.template;
}

// Consulta (paciente com conta) confirmada, direto no banco.
export function insertAppointment(ctx, { startsAt = at(DAYS.tuesday, "09:00"), status = "CONFIRMED", patientId, service } = {}) {
  return prisma.appointment.create({
    data: {
      patientId: patientId === undefined ? ctx.patient.id : patientId,
      professionalId: ctx.clinic.professional.id,
      serviceId: (service ?? ctx.clinic.short).id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 60 * 60000),
      status,
    },
  });
}

// Consulta de paciente avulso (por fora).
export function insertGuest(ctx, { startsAt = at(DAYS.tuesday, "11:00"), status = "CONFIRMED", name = "Maria Paciente", phone = "+5583988081231" } = {}) {
  return prisma.appointment.create({
    data: {
      patientId: null,
      guestName: name,
      guestPhone: phone,
      source: "OFFSITE",
      professionalId: ctx.clinic.professional.id,
      serviceId: ctx.clinic.short.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 60 * 60000),
      status,
    },
  });
}

// Cria uma ficha pela API (a dona preenche) com as respostas minimas do modelo.
export async function fillRecord(ctx, { appointmentId, templateId, answers, who = ctx.asOwner }) {
  const template = await prisma.anamnesisTemplate.findUniqueOrThrow({ where: { id: templateId } });
  const questions = JSON.parse(template.questions);
  return who.post(`${BASE}/records`, {
    appointmentId,
    templateId,
    templateVersion: template.version,
    answers: answers ?? simpleAnswers(questions),
  });
}
