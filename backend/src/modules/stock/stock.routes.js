import { Router } from "express";
import { requirePermission } from "../staff/staff.middleware.js";
import { createStockController } from "./stock.controller.js";

// Estoque minimo (secao 8.6), sob /api/admin/stock. Proprietaria e recepcao (stock.manage). Sem
// nenhum valor. As rotas que alteram estado passam pelo limite de escrita por pessoa.
export function createStockRouter({ limiters, requireStaff, now }) {
  const router = Router({ caseSensitive: true });
  const controller = createStockController({ now });
  const view = [requireStaff(), requirePermission("stock.manage")];
  const write = [...view, limiters.adminWrite];

  router.get("/items", view, controller.list);
  router.post("/items", write, controller.create);
  router.patch("/items/:id", write, controller.update);
  router.post("/items/:id/events", write, controller.record);
  router.delete("/events/:id", write, controller.undo);

  return router;
}
