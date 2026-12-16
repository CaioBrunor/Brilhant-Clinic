import { Router } from "express";
import { requirePermission } from "../staff/staff.middleware.js";
import { createStockController } from "./stock.controller.js";

// Estoque com quantidade (secao 18), sob /api/admin/stock (stock.manage). O valor unitario so sai
// (e so entra) para quem tem finance.view / finance.manage, conferido no service. As rotas que
// alteram estado passam pelo limite de escrita por pessoa.
export function createStockRouter({ limiters, requireStaff, now }) {
  const router = Router({ caseSensitive: true });
  const controller = createStockController({ now });
  const view = [requireStaff(), requirePermission("stock.manage")];
  const write = [...view, limiters.adminWrite];

  router.get("/items", view, controller.list);
  router.post("/items", write, controller.create);
  router.patch("/items/:id", write, controller.update);
  router.delete("/items/:id", write, controller.remove);
  router.post("/items/:id/restocks", write, controller.restock);
  router.post("/items/:id/corrections", write, controller.correct);
  router.get("/items/:id/movements", view, controller.movements);

  return router;
}
