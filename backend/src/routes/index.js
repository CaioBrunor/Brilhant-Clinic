import { Router } from "express";
import { createAuthRouter } from "../modules/auth/auth.routes.js";
import { createAppointmentsRouter } from "../modules/appointments/appointments.routes.js";
import { createAvailabilityRouter } from "../modules/availability/availability.routes.js";
import { createProfessionalsRouter } from "../modules/professionals/professionals.routes.js";
import {
  createAppointmentRatingRouter,
  createRatingsRouter,
} from "../modules/ratings/ratings.routes.js";
import { createServicesRouter } from "../modules/services/services.routes.js";
import { sendData } from "../utils/response.js";

// Agrega as rotas dos modulos. Cada modulo novo (patients, appointments...) entra aqui.
export function createApiRouter(limiters, { now, mailer, background }) {
  const router = Router();

  router.get("/health", (req, res) => sendData(res, { status: "ok" }));
  router.use("/auth", createAuthRouter(limiters, { mailer, background }));
  router.use("/services", createServicesRouter());
  router.use("/professionals", createProfessionalsRouter());
  router.use("/availability", createAvailabilityRouter({ now }));
  router.use("/appointments", createAppointmentsRouter({ limiters, now }));
  // Nota do paciente (fase 4): depois do roteador de agendamentos, que nao tem /:id/rating.
  router.use("/appointments", createAppointmentRatingRouter({ limiters, now }));
  router.use("/ratings", createRatingsRouter({ now }));

  return router;
}
