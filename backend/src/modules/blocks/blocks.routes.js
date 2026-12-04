import { Router } from "express";
import { requirePermission } from "../staff/staff.middleware.js";
import { createBlocksController } from "./blocks.controller.js";

// Bloqueios de agenda (secao 8.4). Sob /api/admin/blocks.
export function createBlocksRouter({ limiters, requireStaff, now }) {
  const router = Router({ caseSensitive: true });
  const controller = createBlocksController({ now });
  const manage = [requireStaff(), requirePermission("blocks.manage"), limiters.adminWrite];

  router.get("/", requireStaff(), requirePermission("agenda.view"), controller.list);
  router.post("/", manage, controller.create);
  router.delete("/:id", manage, controller.remove);

  return router;
}
