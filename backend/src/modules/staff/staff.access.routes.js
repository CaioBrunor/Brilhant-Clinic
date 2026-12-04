import { Router } from "express";
import { createStaffController } from "./staff.controller.js";
import { createRequireStaff, requirePermission } from "./staff.middleware.js";

// Acesso da equipe: entrar, sair, conta e primeiro acesso (secoes 8.2 e 5.5 do plano do painel).
// Monta sob /api/admin. `service` e o createStaffService do app; os limites por IP e por pessoa
// vem de createApp. Rotas sensiveis a maiusculas, como todo o painel.
export function createStaffAccessRouter({ limiters, service }) {
  const router = Router({ caseSensitive: true });
  const controller = createStaffController(service);
  const requireStaff = createRequireStaff(service.authenticate);
  // Sessao -> permissao -> limite de escrita -> (o controller valida a entrada).
  const protectedWrite = [
    requireStaff(),
    requirePermission("account.self"),
    limiters.adminWrite,
  ];

  router.post("/auth/login", limiters.adminLogin, controller.login);
  router.post("/auth/logout", controller.logout);
  router.get("/auth/me", requireStaff(), requirePermission("account.self"), controller.me);
  router.post("/auth/password", protectedWrite, controller.changePassword);
  router.post("/auth/recovery-codes", protectedWrite, controller.regenerateRecoveryCodes);
  router.post("/auth/sessions/revoke-others", protectedWrite, controller.revokeOtherSessions);

  router.post("/setup/start", limiters.adminSetup, controller.setupStart);
  router.post("/setup/complete", limiters.adminSetup, controller.setupComplete);

  return router;
}
