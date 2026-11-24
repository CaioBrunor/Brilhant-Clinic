import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { createAvailabilityController } from "./availability.controller.js";

export function createAvailabilityRouter({ now }) {
  const router = Router();
  const controller = createAvailabilityController({ now });

  router.get("/days", requireAuth, controller.days);
  router.get("/", requireAuth, controller.slots);

  return router;
}
