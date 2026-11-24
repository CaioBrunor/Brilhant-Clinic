import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { createAppointmentsController } from "./appointments.controller.js";

// Criar e cancelar exigem sessao e passam por dois limites: por IP e por usuario. A sessao vem
// antes: sem ela a resposta e 401 e nao gasta a cota do IP, que pode ser de muita gente (wifi
// da clinica, CGNAT das operadoras).
export function createAppointmentsRouter({ limiters, now }) {
  const router = Router();
  const controller = createAppointmentsController({ now });
  const bookingLimits = [requireAuth, limiters.booking, limiters.bookingUser];

  router.get("/", requireAuth, controller.list);
  router.post("/", bookingLimits, controller.create);
  router.post("/:id/cancel", bookingLimits, controller.cancel);

  return router;
}
