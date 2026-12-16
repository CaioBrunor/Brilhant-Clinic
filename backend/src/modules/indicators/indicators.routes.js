import { Router } from "express";
import { requireSameOriginFetch } from "../../middlewares/requireSameOriginFetch.js";
import { requirePermission } from "../staff/staff.middleware.js";
import { createIndicatorsController } from "./indicators.controller.js";

// GET /api/admin/indicators: SEM dinheiro, para a proprietaria e a recepcao (indicators.view).
export function createIndicatorsRouter({ requireStaff, now }) {
  const router = Router({ caseSensitive: true });
  const controller = createIndicatorsController({ now });
  router.get("/", requireStaff(), requirePermission("indicators.view"), controller.indicators);
  return router;
}

// GET /api/admin/finance/indicators: receita, gastos, lucro, ROI e CAC; SO a proprietaria
// (finance.view). A recepcao recebe 403, sem nenhum dado.
export function createFinanceIndicatorsRouter({ requireStaff, now }) {
  const router = Router({ caseSensitive: true });
  const controller = createIndicatorsController({ now });
  // GET que pode gerar os meses dos gastos fixos: Sec-Fetch-Site estrito (17.3).
  router.get(
    "/",
    requireStaff(),
    requirePermission("finance.view"),
    requireSameOriginFetch,
    controller.financeIndicators,
  );
  return router;
}
