import { Router } from "express";
import * as controller from "./auth.controller.js";
import { requireAuth } from "./auth.middleware.js";
import { createPasswordResetController } from "./auth.passwordReset.controller.js";
import { createPasswordResetService } from "./auth.passwordReset.service.js";

// Os limites por IP, o remetente de e-mail (null sem SMTP) e as tarefas pos-resposta sao
// injetados por createApp (permite configurar nos testes).
export function createAuthRouter(limiters, { mailer, background }) {
  const router = Router();
  const passwordReset = createPasswordResetController(
    createPasswordResetService({ mailer, background }),
  );

  router.post("/register", limiters.register, controller.register);
  router.post("/login", limiters.login, controller.login);
  router.post("/logout", controller.logout);
  router.post("/password-reset/request", limiters.passwordResetRequest, passwordReset.request);
  router.post("/password-reset/confirm", limiters.passwordResetConfirm, passwordReset.confirm);
  router.get("/me", requireAuth, controller.me);
  router.patch("/me", requireAuth, controller.updateMe);

  return router;
}
