import { prisma } from "../../database/prisma.js";

export function listActiveProfessionals() {
  return prisma.professional.findMany({
    where: { active: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true },
  });
}
