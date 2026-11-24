import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import * as controller from "./services.controller.js";

export function createServicesRouter() {
  const router = Router();
  router.get("/", requireAuth, controller.list);
  return router;
}
