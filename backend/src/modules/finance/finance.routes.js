import { Router } from "express";
import { requireSameOriginFetch } from "../../middlewares/requireSameOriginFetch.js";
import { requirePermission } from "../staff/staff.middleware.js";
import { createFinanceController } from "./finance.controller.js";

// Financeiro, sob /api/admin/finance (secao 8.5). SO da proprietaria: a permissao
// (finance.view / finance.manage) e conferida antes de validar a entrada, e a recepcao recebe 403
// em todas as rotas. As que alteram estado passam tambem pelo limite de escrita por pessoa. Todo GET
// recusa Sec-Fetch-Site diferente de same-origin: alguns leem E geram os meses dos gastos fixos
// (17.3), e uma pagina de outro subdominio nao pode disparar isso.
export function createFinanceRouter({ limiters, requireStaff, now }) {
  const router = Router({ caseSensitive: true });
  const controller = createFinanceController({ now });
  const view = [requireStaff(), requirePermission("finance.view"), requireSameOriginFetch];
  const manage = [requireStaff(), requirePermission("finance.manage"), limiters.adminWrite];

  router.get("/dashboard", view, controller.dashboard);
  router.get("/entries", view, controller.entries);
  router.get("/categories", view, controller.categories);
  router.post("/entries", manage, controller.createEntry);
  router.patch("/entries/:id", manage, controller.updateEntry);
  router.delete("/entries/:id", manage, controller.deleteEntry);

  router.get("/fixed-expenses", view, controller.fixedExpenses);
  router.post("/fixed-expenses", manage, controller.createFixedExpense);
  router.patch("/fixed-expenses/:id", manage, controller.updateFixedExpense);
  router.post("/fixed-expenses/:id/end", manage, controller.endFixedExpense);
  router.delete("/fixed-expenses/:id", manage, controller.deleteFixedExpense);

  router.get("/appointments/missing-income", view, controller.missingIncome);
  router.get("/appointments/:id/income", view, controller.getIncome);
  router.put("/appointments/:id/income", manage, controller.putIncome);

  return router;
}
