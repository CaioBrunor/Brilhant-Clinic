import { Router } from "express";
import { CLINIC_TIME_ZONE } from "../../config/scheduling.policy.js";
import { addDays, clinicLocalToUtc } from "../../utils/clinicTime.js";
import { sendData } from "../../utils/response.js";
import { requirePermission } from "../staff/staff.middleware.js";
import { auditReadDb } from "./audit.db.js";
import { listAuditEvents } from "./audit.service.js";
import { parseAuditQuery } from "./audit.validator.js";

// GET /api/admin/audit (secao 8.8): SO a proprietaria (audit.view). A auditoria e imutavel: nao ha
// rota de edicao nem de exclusao (so o script de retencao apaga, com usuario de banco proprio).
export function createAuditRouter({ requireStaff }) {
  const router = Router({ caseSensitive: true });

  router.get("/", requireStaff(), requirePermission("audit.view"), async (req, res) => {
    const { from, to, cursor } = parseAuditQuery(req.query);
    const result = await listAuditEvents(auditReadDb, {
      from: clinicLocalToUtc(from, 0),
      to: clinicLocalToUtc(addDays(to, 1), 0),
      cursor,
    });
    sendData(res, { timeZone: CLINIC_TIME_ZONE, ...result });
  });

  return router;
}
