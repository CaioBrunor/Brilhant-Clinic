import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import * as controller from "./professionals.controller.js";

export function createProfessionalsRouter() {
  const router = Router();
  router.get("/", requireAuth, controller.list);
  return router;
}
