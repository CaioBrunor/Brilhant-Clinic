import express, { Router } from "express";
import { AppError } from "../../utils/errors.js";
import { requireSameOriginFetch } from "../../middlewares/requireSameOriginFetch.js";
import { requirePermission } from "../staff/staff.middleware.js";
import { createAnamnesisController } from "./anamnesis.controller.js";
import { createAnamnesisService } from "./anamnesis.service.js";

// Ate um modelo cheio (40 perguntas x 15 opcoes) passa de 10 kB: so a anamnese le corpo de ate
// 128 kB, e so DEPOIS de sessao, permissao e limite.
const BODY_LIMIT = "128kb";

// Anamnese, sob /api/admin/anamnesis (docs/painel-administrativo.md, 17.5 e 17.8). O app.js monta este
// roteador ANTES da cadeia geral do painel, com a cadeia propria (adminApi, origem, JSON, cookies).
// Em CADA rota: requireStaff -> permissao da rota -> chaves saudaveis (503) -> limitador -> so entao o
// corpo. Sem sessao, permissao ou cota, o corpo nem e lido.
export function createAnamnesisRouter({ limiters, requireStaff, now, keyring, keyCheck }) {
  const router = Router({ caseSensitive: true });
  const controller = createAnamnesisController({ service: createAnamnesisService({ keyring }), now });
  const readBody = express.json({ limit: BODY_LIMIT, strict: true });

  // Todo GET pode gravar auditoria: Sec-Fetch-Site estrito, antes de qualquer outra coisa.
  router.use((req, res, next) =>
    req.method === "GET" || req.method === "HEAD" ? requireSameOriginFetch(req, res, next) : next(),
  );

  const guard = (permission, ...limits) => [
    requireStaff(),
    requirePermission(permission),
    keyCheck.requireHealthyKeys,
    ...limits,
  ];
  const write = (permission) => [...guard(permission, limiters.adminWrite), readBody];

  router.get("/templates", guard("anamnesis.view"), controller.templates);
  router.get("/templates/:id", guard("anamnesis.view"), controller.template);
  router.post("/templates", write("anamnesis.templates"), controller.createTemplate);
  router.put("/templates/:id", write("anamnesis.templates"), controller.updateTemplate);
  router.patch("/templates/:id", write("anamnesis.templates"), controller.setTemplateActive);
  router.post("/templates/:id/review", write("anamnesis.templates"), controller.reviewTemplate);

  router.get(
    "/appointments/:appointmentId/records",
    guard("anamnesis.view", limiters.anamnesisList),
    controller.appointmentRecords,
  );
  router.get("/records/:id", guard("anamnesis.view", limiters.anamnesisRead), controller.record);
  router.post("/records", write("anamnesis.fill"), controller.createRecord);
  router.put("/records/:id", write("anamnesis.fill"), controller.updateRecord);

  // 404 proprio: nada em /api/admin/anamnesis cai na cadeia geral do painel (e no corpo de 10 kB).
  router.use((req, res, next) => next(new AppError(404, "NOT_FOUND", "Recurso não encontrado.")));

  return router;
}
