// Dados iniciais da fase 3 (profissional, procedimentos e horario de atendimento) e, desde 2026-12-07,
// os dois modelos prontos de anamnese (provisorios ate a proprietaria revisar).
// Idempotente: roda quantas vezes quiser e nunca sobrescreve o que a clinica ja ajustou
// (duracao, preco, ativo): so cria o que falta. Uso: npm run db:seed (banco de desenvolvimento).
import { prisma } from "../src/database/prisma.js";
import { syncBuiltinTemplates } from "../src/modules/anamnesis/anamnesis.seed.js";

const PROFESSIONAL_NAME = "Brunna Emanuelly";

// Slugs e nomes iguais a frontend/src/content/procedures.js. Duracao provisoria de 60 min.
// Periodontia saiu em 2026-11-18: a profissional nao realiza (decisao do usuario).
const SERVICES = [
  ["design-de-sorriso", "Design de sorriso", "DENTISTRY"],
  ["facetas", "Facetas", "DENTISTRY"],
  ["facetas-em-resina", "Facetas em resina", "DENTISTRY"],
  ["clareamento-dental", "Clareamento dental", "DENTISTRY"],
  ["botox", "Botox", "FACIAL_HARMONIZATION"],
  ["bioestimulador-de-colageno", "Bioestimulador de colágeno", "FACIAL_HARMONIZATION"],
  ["rinomodelacao", "Rinomodelação", "FACIAL_HARMONIZATION"],
  ["bigode-chines", "Tratamento do bigode chinês", "FACIAL_HARMONIZATION"],
];

// Procedimentos que a clinica deixou de oferecer. Saem do banco; se ja houver consulta marcada
// neles, ficam so desativados, para o historico do paciente continuar valido.
const RETIRED_SLUGS = ["periodontia"];

// Minutos desde 00:00 no fuso da clinica. Seg-sex 09-12 e 14-19; sabado 09-13; domingo fechado.
const hours = (h) => h * 60;
const WORKING_HOURS = [
  ...[1, 2, 3, 4, 5].flatMap((weekday) => [
    [weekday, hours(9), hours(12)],
    [weekday, hours(14), hours(19)],
  ]),
  [6, hours(9), hours(13)],
];

async function seed() {
  let professional = await prisma.professional.findFirst({ where: { name: PROFESSIONAL_NAME } });
  professional ??= await prisma.professional.create({ data: { name: PROFESSIONAL_NAME } });

  for (const [index, [slug, name, category]] of SERVICES.entries()) {
    const service = await prisma.service.upsert({
      where: { slug },
      create: { slug, name, category, sortOrder: index + 1 },
      update: {},
      select: { id: true },
    });
    await prisma.professionalService.upsert({
      where: {
        professionalId_serviceId: { professionalId: professional.id, serviceId: service.id },
      },
      create: { professionalId: professional.id, serviceId: service.id },
      update: {},
    });
  }

  // Tenta apagar direto: o banco decide numa operacao so (sem corrida entre contar e apagar).
  // O vinculo com a profissional sai junto (cascade); consultas impedem a exclusao (Restrict).
  for (const slug of RETIRED_SLUGS) {
    try {
      await prisma.service.delete({ where: { slug } });
    } catch (error) {
      if (error?.code === "P2025") continue; // ja nao existe
      if (error?.code !== "P2003") throw error;
      await prisma.service.update({ where: { slug }, data: { active: false } });
    }
  }

  for (const [weekday, startMinute, endMinute] of WORKING_HOURS) {
    await prisma.workingHours.upsert({
      where: {
        professionalId_weekday_startMinute: {
          professionalId: professional.id,
          weekday,
          startMinute,
        },
      },
      create: { professionalId: professional.id, weekday, startMinute, endMinute },
      update: {},
    });
  }
}

try {
  await seed();
  await syncBuiltinTemplates(prisma);
  process.stdout.write("Seed concluido.\n");
} finally {
  await prisma.$disconnect();
}
