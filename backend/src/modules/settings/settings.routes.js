import { Router } from "express";
import { requirePermission } from "../staff/staff.middleware.js";
import { createSettingsController } from "./settings.controller.js";

// Configuracoes, sob /api/admin/settings (secao 8.8). SO a proprietaria (settings.manage): a recepcao
// recebe 403 antes de qualquer validacao. /settings/services e, junto com /finance, uma das duas
// rotas do painel que carregam dinheiro (o preco, que e publico no site).
export function createSettingsRouter({ limiters, requireStaff, now }) {
  const router = Router({ caseSensitive: true });
  const controller = createSettingsController({ now });
  const view = [requireStaff(), requirePermission("settings.manage")];
  const write = [...view, limiters.adminWrite];

  router.get("/services", view, controller.services);
  router.patch("/services/:id", write, controller.updateService);
  router.get("/working-hours", view, controller.workingHours);
  router.put("/working-hours", write, controller.putWorkingHours);

  return router;
}
