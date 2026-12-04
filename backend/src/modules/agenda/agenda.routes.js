import { Router } from "express";
import { requirePermission } from "../staff/staff.middleware.js";
import { ACTION_PERMISSION } from "./agenda.actions.js";
import { createAgendaController } from "./agenda.controller.js";

// Rotas sob /api/admin (secao 8.3). Cada rota declara UMA permissao, conferida antes de validar a
// entrada; as que alteram estado passam tambem pelo limite de escrita por pessoa (adminWrite).
// `requireStaff` e a fabrica de createRequireStaff (modulo staff).
export function createAgendaRouter({ limiters, requireStaff, now }) {
  const router = Router({ caseSensitive: true });
  const controller = createAgendaController({ now });
  const view = [requireStaff(), requirePermission("agenda.view")];

  router.get("/services", view, controller.services);
  router.get("/professionals", view, controller.professionals);

  // O contador NAO renova a sessao (touch: false), senao a consulta automatica a manteria viva
  // para sempre e o corte por inatividade nao valeria. Vem antes de /appointments/:id.
  router.get(
    "/appointments/pending-count",
    requireStaff({ touch: false }),
    requirePermission("agenda.view"),
    controller.pendingCount,
  );
  router.get("/appointments/pending", view, controller.pending);
  router.get("/appointments", view, controller.list);
  router.get("/appointments/:id", view, controller.detail);

  router.post(
    "/appointments",
    requireStaff(),
    requirePermission("offsite.create"),
    limiters.adminWrite,
    limiters.offsiteCreate,
    controller.createOffsite,
  );

  // confirm, decline, approve, reject, withdraw, cancel, complete, no-show, reopen
  const PATHS = { noShow: "no-show" };
  for (const [action, permission] of Object.entries(ACTION_PERMISSION)) {
    router.post(
      `/appointments/:id/${PATHS[action] ?? action}`,
      requireStaff(),
      requirePermission(permission),
      limiters.adminWrite,
      controller.transition(action),
    );
  }

  return router;
}
