import { prisma } from "../../database/prisma.js";

// So o que o paciente pode ver. Duracao e preco passaram a ser publicos por decisao do
// usuario em 2026-11-19: a pagina de agendamento mostra a duracao media e o valor ao
// escolher o procedimento. priceCents e null enquanto a clinica nao informar o preco.
// As regioes do rosto ligadas (2026-12-07) tambem trazem o preco, que e publico como o do
// procedimento; chave fora do catalogo e ignorada em services.service.js.
export function listActiveServices() {
  return prisma.service.findMany({
    where: { active: true },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      category: true,
      durationMinutes: true,
      priceCents: true,
      faceRegions: { select: { regionKey: true, priceCents: true } },
    },
  });
}
