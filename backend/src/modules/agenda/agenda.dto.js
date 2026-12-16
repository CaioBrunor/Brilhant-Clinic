import { toRegionViews } from "../faceRegions/faceRegions.catalog.js";
import { allowedActionsFor } from "./agenda.actions.js";

// Mapeadores explicitos (secao 8.1 do plano): a lista do que sai esta aqui, nunca o objeto do
// Prisma espalhado. A agenda NAO traz valor, preco nem nada que dependa de lancamento financeiro,
// para nenhum perfil, e nunca o e-mail do paciente (D13).
export function toAppointmentView(row, staff, now) {
  const hasAccount = row.patient !== null;
  return {
    id: row.id,
    status: row.status,
    source: row.source,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    service: { id: row.service.id, name: row.service.name },
    professional: { id: row.professional.id, name: row.professional.name },
    // So os nomes das regioes do rosto, para os dois perfis; nunca o preco (17.4).
    faceRegions: toRegionViews(row.faceRegions),
    faceRegionsDeferred: row.faceRegionsDeferred,
    patient: hasAccount
      ? { type: "ACCOUNT", name: row.patient.name, phone: row.patient.phone }
      : { type: "GUEST", name: row.guestName, phone: row.guestPhone },
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdByStaff
      ? { id: row.createdByStaff.id, name: row.createdByStaff.name }
      : null,
    allowedActions: allowedActionsFor(row, staff, now),
  };
}

export const toServiceView = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  durationMinutes: row.durationMinutes,
  active: row.active,
  faceRegions: toRegionViews(row.faceRegions),
});

export const toProfessionalView = (row) => ({ id: row.id, name: row.name });
