import { Router } from "express";
import { createAgendaRouter } from "../modules/agenda/agenda.routes.js";
import { createAuditRouter } from "../modules/audit/audit.routes.js";
import { createBlocksRouter } from "../modules/blocks/blocks.routes.js";
import { createFinanceRouter } from "../modules/finance/finance.routes.js";
import {
  createFinanceIndicatorsRouter,
  createIndicatorsRouter,
} from "../modules/indicators/indicators.routes.js";
import { createStaffAccessRouter } from "../modules/staff/staff.access.routes.js";
import { createStaffPhotoRouter } from "../modules/staff/staff.photo.routes.js";
import { createRequireStaff } from "../modules/staff/staff.middleware.js";
import { createSettingsRouter } from "../modules/settings/settings.routes.js";
import { createStockRouter } from "../modules/stock/stock.routes.js";
import { createStaffService } from "../modules/staff/staff.service.js";
import { createStaffTeamRouter } from "../modules/staff/staff.team.routes.js";
import { AppError } from "../utils/errors.js";

// Rotas do painel da equipe, sob /api/admin (cadeia propria em app.js). Cada modulo novo do painel
// (financeiro, indicadores, estoque, equipe, auditoria, configuracoes) entra aqui.
// Devolve { router, staffService, requireStaff }: o servidor usa o service na limpeza horaria e o
// app.js usa o requireStaff na cadeia propria da anamnese (montada antes desta).
export function createAdminRouter(limiters, { now, background }) {
  const router = Router({ caseSensitive: true });
  const staffService = createStaffService({ now, background });
  const requireStaff = createRequireStaff(staffService.authenticate);

  router.use(createStaffAccessRouter({ limiters, service: staffService }));
  router.use(createStaffPhotoRouter({ limiters, requireStaff, now }));
  router.use(createAgendaRouter({ limiters, requireStaff, now }));
  router.use("/blocks", createBlocksRouter({ limiters, requireStaff, now }));
  router.use("/finance/indicators", createFinanceIndicatorsRouter({ requireStaff, now }));
  router.use("/finance", createFinanceRouter({ limiters, requireStaff, now }));
  router.use("/indicators", createIndicatorsRouter({ requireStaff, now }));
  router.use("/stock", createStockRouter({ limiters, requireStaff, now }));
  router.use(
    "/staff",
    createStaffTeamRouter({ limiters, requireStaff, now, withReauth: staffService.withReauth }),
  );
  router.use("/audit", createAuditRouter({ requireStaff }));
  router.use("/settings", createSettingsRouter({ limiters, requireStaff, now }));

  // 404 proprio: uma rota inexistente em /api/admin nunca cai na cadeia do paciente.
  router.use((req, res, next) => next(new AppError(404, "NOT_FOUND", "Recurso não encontrado.")));

  return { router, staffService, requireStaff };
}
