import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { createRatingsController } from "./ratings.controller.js";

// Nota do paciente, no SITE (cadeia /api, sessao do paciente). Nao existe no painel.
//
// GET /api/ratings/pending: a consulta que ainda pode ser avaliada (ou null).
export function createRatingsRouter({ now }) {
  const router = Router();
  const controller = createRatingsController({ now });
  router.get("/pending", requireAuth, controller.pending);
  return router;
}

// POST /api/appointments/:id/rating. Montado em /appointments, depois do roteador de agendamentos
// (que nao tem esta rota): a sessao vem antes dos limites, como criar e cancelar (a recusa por falta
// de sessao nao gasta a cota do IP), e usa os MESMOS dois limitadores: por IP e por paciente.
export function createAppointmentRatingRouter({ limiters, now }) {
  const router = Router();
  const controller = createRatingsController({ now });
  router.post("/:id/rating", requireAuth, limiters.booking, limiters.bookingUser, controller.rate);
  return router;
}
