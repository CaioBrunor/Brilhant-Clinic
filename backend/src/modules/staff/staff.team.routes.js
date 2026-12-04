import { Router } from "express";
import { sendData } from "../../utils/response.js";
import { requirePermission } from "./staff.middleware.js";
import { createStaffTeamService } from "./staff.team.service.js";
import { parseInviteInput, parseReauthInput, parseStaffIdParam } from "./staff.team.validator.js";

// Equipe, sob /api/admin/staff (secao 8.8). SO a proprietaria (staff.manage): a recepcao recebe 403
// antes de qualquer validacao. As acoes de escrita pedem o codigo do app dela (reauthCode) e passam
// pelo limite de escrita por pessoa.
export function createStaffTeamRouter({ limiters, requireStaff, now, withReauth }) {
  const router = Router({ caseSensitive: true });
  const service = createStaffTeamService({ now, withReauth });
  const view = [requireStaff(), requirePermission("staff.manage")];
  const write = [...view, limiters.adminWrite];

  router.get("/", view, async (req, res) => {
    sendData(res, await service.listStaff());
  });

  router.post("/", write, async (req, res) => {
    const input = parseInviteInput(req.body);
    sendData(res, await service.invite({ actor: req.staff, input }), 201);
  });

  router.post("/:id/reset-access", write, async (req, res) => {
    const id = parseStaffIdParam(req.params);
    const input = parseReauthInput(req.body);
    sendData(res, await service.resetAccess({ actor: req.staff, id, input, ip: req.ip ?? null }));
  });

  router.post("/:id/disable", write, async (req, res) => {
    const id = parseStaffIdParam(req.params);
    const input = parseReauthInput(req.body);
    sendData(res, await service.disable({ actor: req.staff, id, input }));
  });

  return router;
}
